import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCenter,
  pointerWithin,
  MeasuringStrategy,
  type CollisionDetection,
  type DragOverEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  FolderPlus,
  X,
  MoreHorizontal,
  Star,
  Pencil,
  ArrowUp,
  ArrowDown,
  FolderInput,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { FieldGroup } from "@/components/ui/field";
import { IdentityHeader } from "@/components/identity-header";
import { LinkTile } from "@/components/link-tile";
import { SpaceFilterBar } from "@/components/space-filters";
import { SpaceLinkDialog } from "@/components/space-link-dialog";
import { Blank, Busy, Failure, Loading, TextField } from "@/components/common";
import { api, ApiError, queryClient, useApi } from "@/lib/api";
import {
  copyOrder,
  emptyFilters,
  filterSpace,
  type SpaceFilters,
} from "@/lib/space";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useHomeControls } from "@/lib/home-controls";
import { EditTransition } from "@/components/page-transition";
import type { Dashboard, Item, Profile, Section } from "@/lib/types";

type Order = Dashboard["order"];
type Action = "edit" | "remove" | "favorite" | "up" | "down" | `move:${string}`;
const itemTitle = (item: Item) => item.labelOverride || item.link.title;
const tileData = (item: Item) => ({
  ...item.link,
  title: itemTitle(item),
  featured: !!item.link.featured,
});
const tileStyle = (item: Item) => ({
  ...item.link.style,
  ...item.styleOverrides,
});
async function refreshSpace() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["links"] }),
    queryClient.invalidateQueries({ queryKey: ["home"] }),
    queryClient.invalidateQueries({ queryKey: ["home-saved"] }),
  ]);
}

export function PersonalHome(props: { profile: Profile }) {
  const query = useApi<Dashboard>(
    ["home", props.profile.membershipId!],
    "/me/home",
  );
  if (query.isPending) return <Loading />;
  if (!query.data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space
      key={props.profile.membershipId}
      {...props}
      dashboard={query.data}
      backgroundError={query.error || undefined}
    />
  );
}
function Space({
  profile,
  dashboard,
  backgroundError,
}: {
  profile: Profile;
  dashboard: Dashboard;
  backgroundError?: Error;
}) {
  const controls = useHomeControls();
  const editor = controls.editing;
  const [params] = useSearchParams();
  const favoriteParam = params.get("favoritos");
  const [filters, setFilters] = useState<SpaceFilters>({
    ...emptyFilters,
    favorite: params.get("favoritos") === "1",
  });
  useEffect(() => {
    setFilters((value) => ({ ...value, favorite: favoriteParam === "1" }));
  }, [favoriteParam]);
  const reducedMotion = useReducedMotion();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [linkDialog, setLinkDialog] = useState<{
    item?: Item;
    category?: string;
  }>();
  const [categoryDialog, setCategoryDialog] = useState<{
    section?: Section;
    version: number;
  }>();
  const [deletingCategory, setDeletingCategory] = useState<{
    section: Section;
    version: number;
  }>();
  const [preview, setPreview] = useState<Order>();
  const previewRef = useRef<Order | undefined>(undefined);
  const [active, setActive] = useState<string>();
  const intentHandled = useRef<string | undefined>(undefined);
  const saving = useRef(false);
  useEffect(() => {
    const id = controls.favoriteIntent;
    if (!id || intentHandled.current === id) return;
    intentHandled.current = id;
    controls.clearFavoriteIntent();
    const item = dashboard.items.find((item) => item.id === id);
    if (item && !item.favorite) void action(item, "favorite");
  });
  const dragVersion = useRef(dashboard.version);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 7 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const filtered =
    !!filters.search.trim() ||
    filters.category !== "all" ||
    filters.favorite ||
    filters.source !== "all" ||
    filters.sort !== "manual";
  const canDrag = editor && !pending && !filtered;
  const order = preview || dashboard.order;
  const ordered = order
    .flatMap((section) => section.itemIds)
    .map((id) => dashboard.items.find((item) => item.id === id))
    .filter((item): item is Item => !!item);
  const visible = filterSpace(ordered, filters);
  const displayOrder =
    filters.sort === "manual"
      ? order
      : [{ id: "sorted-results", itemIds: visible.map((item) => item.id) }];
  const dragged = dashboard.items.find((item) => item.id === active);
  const label = dragged ? itemTitle(dragged) : "";
  const collision: CollisionDetection = (args) => {
    const hits = args.pointerCoordinates
      ? pointerWithin(args)
      : closestCenter(args);
    const items = hits.filter((hit) => !String(hit.id).startsWith("category:"));
    return items.length ? items : hits;
  };
  function draft(value: Order | undefined) {
    previewRef.current = value;
    setPreview(value);
  }
  async function commit(path: string, method: string, body: unknown) {
    if (saving.current) return false;
    saving.current = true;
    setPending(true);
    setError(undefined);
    try {
      await api(path, method, body);
      await refreshSpace();
      return true;
    } catch (error) {
      setError(error as Error);
      if (error instanceof ApiError && error.status === 409)
        await refreshSpace();
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  }
  async function saveOrder(next: Order, version = dashboard.version) {
    return commit("/me/home/order", "PUT", { version, sections: next });
  }
  function destination(id: string, next: Order) {
    return id.startsWith("category:")
      ? next.find((section) => section.id === id.slice(9))
      : next.find((section) => section.itemIds.includes(id));
  }
  function crossCategory(event: DragOverEvent) {
    if (!event.over) return;
    const next = (previewRef.current || copyOrder(dashboard)).map(
      (section) => ({ ...section, itemIds: [...section.itemIds] }),
    );
    const from = next.find((section) =>
      section.itemIds.includes(String(event.active.id)),
    );
    const target = destination(String(event.over.id), next);
    if (!from || !target || from.id === target.id) return;
    from.itemIds = from.itemIds.filter((id) => id !== event.active.id);
    const index = target.itemIds.indexOf(String(event.over.id));
    const after =
      !!event.active.rect.current.translated &&
      event.active.rect.current.translated.top >
        event.over.rect.top + event.over.rect.height / 2;
    target.itemIds.splice(
      index < 0 ? target.itemIds.length : index + Number(after),
      0,
      String(event.active.id),
    );
    draft(next);
  }
  async function finishDrag(event: DragEndEvent) {
    setActive(undefined);
    if (!event.over) {
      draft(undefined);
      return;
    }
    const next = (previewRef.current || copyOrder(dashboard)).map(
      (section) => ({ ...section, itemIds: [...section.itemIds] }),
    );
    const from = next.find((section) =>
      section.itemIds.includes(String(event.active.id)),
    );
    const target = destination(String(event.over.id), next);
    if (!from || !target) {
      draft(undefined);
      return;
    }
    if (from.id === target.id) {
      const over = target.itemIds.indexOf(String(event.over.id));
      if (over >= 0)
        target.itemIds = arrayMove(
          target.itemIds,
          target.itemIds.indexOf(String(event.active.id)),
          over,
        );
    } else {
      from.itemIds = from.itemIds.filter((id) => id !== event.active.id);
      const index = target.itemIds.indexOf(String(event.over.id));
      target.itemIds.splice(
        index < 0 ? target.itemIds.length : index,
        0,
        String(event.active.id),
      );
    }
    if (JSON.stringify(next) !== JSON.stringify(dashboard.order)) {
      draft(next);
      await saveOrder(next, dragVersion.current);
    }
    draft(undefined);
  }
  async function action(item: Item, action: Action) {
    if (pending) return;
    if (action === "edit") {
      setLinkDialog({ item });
      return;
    }
    if (action === "remove") {
      if (
        await commit(`/me/home/items/${item.id}`, "DELETE", {
          version: dashboard.version,
        })
      )
        toast.success("Link ocultado. Você pode recuperá-lo em Links salvos.");
      return;
    }
    if (action === "favorite") {
      const key = ["home", profile.membershipId!];
      const favorite = !item.favorite;
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<Dashboard>(
        key,
        (previous) =>
          previous && {
            ...previous,
            items: previous.items.map((row) =>
              row.id === item.id ? { ...row, favorite } : row,
            ),
          },
      );
      const saved = await commit(`/me/home/items/${item.id}`, "PATCH", {
        version: dashboard.version,
        favorite,
      });
      if (!saved) {
        queryClient.setQueryData<Dashboard>(key, (current) =>
          current && current.version === dashboard.version
            ? {
                ...current,
                items: current.items.map((row) =>
                  row.id === item.id
                    ? { ...row, favorite: item.favorite }
                    : row,
                ),
              }
            : current,
        );
        await refreshSpace();
      }
      return;
    }
    const next = copyOrder(dashboard);
    const from = next.find((section) => section.itemIds.includes(item.id))!;
    if (action.startsWith("move:")) {
      const to = next.find((section) => section.id === action.slice(5));
      if (!to || to.id === from.id) return;
      from.itemIds = from.itemIds.filter((id) => id !== item.id);
      to.itemIds.push(item.id);
    } else {
      const index = from.itemIds.indexOf(item.id);
      const to = index + (action === "up" ? -1 : 1);
      if (to < 0 || to >= from.itemIds.length) return;
      from.itemIds = arrayMove(from.itemIds, index, to);
    }
    await saveOrder(next);
  }
  async function categoryAction(
    section: Section,
    action: "rename" | "remove" | "up" | "down",
  ) {
    if (action === "rename") {
      setCategoryDialog({ section, version: dashboard.version });
      return;
    }
    if (action === "remove") {
      setDeletingCategory({ section, version: dashboard.version });
      return;
    }
    const next = copyOrder(dashboard);
    const index = next.findIndex((entry) => entry.id === section.id);
    const to = index + (action === "up" ? -1 : 1);
    if (to >= 0 && to < next.length)
      await saveOrder(arrayMove(next, index, to));
  }
  function resetFilters() {
    setFilters({ ...emptyFilters });
  }
  return (
    <section className="linktree-page personal-space">
      <IdentityHeader
        analyticsPublic
        name={profile.organization?.name}
        description={profile.organization?.description}
        socialLinks={profile.organization?.theme.publicHome?.socialLinks}
        logoUrl={
          profile.organization?.theme.logoAssetId
            ? `/api/v1/assets/${profile.organization.theme.logoAssetId}`
            : undefined
        }
      />
      <EditTransition editing={editor}>
        <div className="space-heading">
          <h2>Editar links</h2>
          <div className="space-actions">
            <Button onClick={() => setLinkDialog({})} disabled={pending}>
              <Plus data-icon="inline-start" />
              Adicionar link
            </Button>
            <Button
              variant="outline"
              onClick={() => setCategoryDialog({ version: dashboard.version })}
              disabled={pending}
            >
              <FolderPlus data-icon="inline-start" />
              Nova categoria
            </Button>
          </div>
        </div>
      </EditTransition>
      <SpaceFilterBar
        filters={filters}
        onChange={setFilters}
        sections={dashboard.sections}
      />
      {(pending || editor) && (
        <div className="space-feedback">
          {pending && (
            <span role="status" aria-live="polite">
              Salvando…
            </span>
          )}
          {editor &&
            (filtered ? (
              <Button variant="link" size="sm" onClick={resetFilters}>
                Limpar para reorganizar
              </Button>
            ) : (
              <span>Arraste os links para organizar.</span>
            ))}
        </div>
      )}
      {(error || backgroundError) && (
        <div className="mb-5">
          <Failure
            error={error || backgroundError}
            retry={() => {
              setError(undefined);
              void refreshSpace();
            }}
          />
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={(event) => {
          dragVersion.current = dashboard.version;
          draft(copyOrder(dashboard));
          setActive(String(event.active.id));
        }}
        onDragOver={crossCategory}
        onDragEnd={(event) => void finishDrag(event)}
        onDragCancel={() => {
          setActive(undefined);
          draft(undefined);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Pressione espaço para pegar um link. Use as setas para mover. Pressione espaço para soltar ou Escape para cancelar. Também há comandos no menu de cada link.",
          },
          announcements: {
            onDragStart: () => `${label || "Link"} selecionado.`,
            onDragOver: ({ over }) =>
              over ? "Nova posição disponível." : "Fora das categorias.",
            onDragEnd: () => "Organização concluída.",
            onDragCancel: () => "Movimentação cancelada.",
          },
        }}
      >
        <SortableContext
          items={ordered.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          {displayOrder.map((entry, index) => {
            const storedSection = dashboard.sections.find(
              (section) => section.id === entry.id,
            );
            const section =
              storedSection ||
              (entry.id === "sorted-results"
                ? {
                    id: entry.id,
                    position: 0,
                    name: {
                      manual: "Meus links",
                      newest: "Últimos adicionados",
                      oldest: "Mais antigos",
                      az: "Nome: A–Z",
                      za: "Nome: Z–A",
                    }[filters.sort],
                  }
                : undefined);
            if (!section) return null;
            const group = visible.filter((item) =>
              entry.itemIds.includes(item.id),
            );
            if (!group.length && (!editor || filtered)) return null;
            if (
              !group.length &&
              section.isDefault &&
              dashboard.sections.length > 1 &&
              dashboard.items.length > 0
            )
              return null;
            return (
              <CategoryDrop
                key={section.id}
                section={section}
                disabled={!canDrag}
                empty={!group.length}
              >
                <div className="space-category-heading">
                  <h2>{section.name}</h2>
                  <div className="flex items-center gap-1">
                    {!group.length && editor && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => setLinkDialog({ category: section.id })}
                      >
                        <Plus data-icon="inline-start" />
                        Adicionar link
                      </Button>
                    )}
                    {editor && storedSection && (
                      <CategoryMenu
                        section={section}
                        first={index === 0}
                        last={index === order.length - 1}
                        disabled={pending}
                        onAction={(action) =>
                          void categoryAction(section, action)
                        }
                      />
                    )}
                  </div>
                </div>
                {group.length ? (
                  <ul
                    className="linktree-links"
                    aria-label={`Links de ${section.name}`}
                  >
                    {group.map((item, itemIndex) => (
                      <SpaceCard
                        key={item.id}
                        item={item}
                        sections={dashboard.sections}
                        editor={editor}
                        canDrag={canDrag}
                        pending={pending}
                        compact={dashboard.density === "compact"}
                        first={itemIndex === 0}
                        last={itemIndex === group.length - 1}
                        onAction={(value) => void action(item, value)}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="sr-only">
                    Adicione ou arraste links para esta categoria.
                  </p>
                )}
              </CategoryDrop>
            );
          })}
        </SortableContext>
        <DragOverlay
          adjustScale={false}
          dropAnimation={
            reducedMotion
              ? null
              : { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" }
          }
        >
          {dragged ? (
            <div className="space-drag-overlay" aria-hidden="true">
              <LinkTile
                link={tileData(dragged)}
                style={tileStyle(dragged)}
                compact={dashboard.density === "compact"}
                interactive={false}
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      {!visible.length && (!editor || filtered) && (
        <Blank
          title={filtered ? "Nenhum link encontrado" : "Seu espaço começa aqui"}
          description={
            filtered
              ? "Tente outro termo ou ajuste os filtros."
              : "Adicione seus primeiros links e organize em categorias."
          }
          action={
            filtered ? (
              <Button variant="outline" onClick={resetFilters}>
                Limpar busca e filtros
              </Button>
            ) : (
              <Button onClick={controls.requestEdit}>
                Adicionar meu primeiro link
              </Button>
            )
          }
        />
      )}
      {linkDialog && (
        <SpaceLinkDialog
          key={linkDialog.item?.id || "new"}
          item={linkDialog.item}
          initialCategory={linkDialog.category}
          dashboard={dashboard}
          onClose={() => setLinkDialog(undefined)}
          onSaved={refreshSpace}
        />
      )}
      {categoryDialog && (
        <CategoryDialog
          section={categoryDialog.section}
          pending={pending}
          error={error}
          onClose={() => {
            setCategoryDialog(undefined);
            setError(undefined);
          }}
          onSave={async (name) => {
            const section = categoryDialog.section;
            if (
              await commit(
                section
                  ? `/me/home/sections/${section.id}`
                  : "/me/dashboard/sections",
                section ? "PATCH" : "POST",
                { name, version: categoryDialog.version },
              )
            )
              setCategoryDialog(undefined);
          }}
        />
      )}
      <AlertDialog
        open={!!deletingCategory}
        onOpenChange={(open) => !open && setDeletingCategory(undefined)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remover a categoria {deletingCategory?.section.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Os links serão movidos para a categoria principal. Nenhum link
              será apagado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <Failure error={error} />}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={async (event) => {
                event.preventDefault();
                if (!deletingCategory) return;
                const target = dashboard.sections.find(
                  (section) => section.isDefault,
                )!;
                if (
                  await commit(
                    `/me/home/sections/${deletingCategory.section.id}`,
                    "DELETE",
                    {
                      version: deletingCategory.version,
                      targetSectionId: target.id,
                    },
                  )
                )
                  setDeletingCategory(undefined);
              }}
            >
              Remover categoria
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function CategoryDrop({
  section,
  disabled,
  children,
  empty,
}: {
  section: Section;
  disabled: boolean;
  children: ReactNode;
  empty: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `category:${section.id}`,
    disabled,
  });
  return (
    <section
      ref={setNodeRef}
      className={cn("space-category", isOver && "is-over", empty && "is-empty")}
    >
      {children}
    </section>
  );
}
function SpaceCard({
  item,
  sections,
  editor,
  canDrag,
  pending,
  compact,
  first,
  last,
  onAction,
}: {
  item: Item;
  sections: Section[];
  editor: boolean;
  canDrag: boolean;
  pending: boolean;
  compact: boolean;
  first: boolean;
  last: boolean;
  onAction: (action: Action) => void;
}) {
  const sortable = useSortable({
    id: item.id,
    disabled: !canDrag,
    transition: { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" },
  });
  return (
    <li
      ref={sortable.setNodeRef}
      className={cn(
        "space-card",
        editor && "is-editing",
        sortable.isDragging && "is-dragging",
      )}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
    >
      <div className="space-card-content">
        <div className={cn(editor && "space-card-wiggle")}>
          <LinkTile
            link={tileData(item)}
            analytics={
              !item.personal &&
              item.link.visibility === "PUBLIC" &&
              item.link.showOnHomepage
                ? {
                    name: item.link.title,
                    category: item.link.section?.name,
                    featured: !!item.link.featured,
                  }
                : undefined
            }
            style={tileStyle(item)}
            compact={compact}
            interactive={!editor}
            favoriteSpace
            dragProps={
              editor
                ? {
                    ...sortable.attributes,
                    ...(canDrag ? sortable.listeners : {}),
                    "aria-label": `Arrastar ${itemTitle(item)}`,
                    "aria-disabled": !canDrag,
                  }
                : undefined
            }
          />
        </div>
        <Button
          variant="ghost"
          size="icon-touch"
          className="space-star"
          aria-label={`${item.favorite ? "Desfavoritar" : "Favoritar"} ${itemTitle(item)}`}
          aria-pressed={item.favorite}
          disabled={pending}
          onClick={() => onAction("favorite")}
          style={{
            color:
              tileStyle(item).color ||
              (item.link.featured ? "var(--primary-foreground)" : undefined),
          }}
        >
          <Star fill={item.favorite ? "currentColor" : "none"} />
        </Button>
        <div
          className="space-card-controls"
          inert={!editor || undefined}
          aria-hidden={!editor}
        >
          <Button
            variant="destructive-utility"
            size="icon-touch"
            className="space-remove"
            aria-label={`Remover ${itemTitle(item)}`}
            disabled={pending}
            onClick={() => onAction("remove")}
          >
            <X />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="utility"
                size="icon-lg"
                aria-label={`Opções de ${itemTitle(item)}`}
                disabled={pending}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => onAction("edit")}>
                  <Pencil />
                  Editar link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onAction("favorite")}>
                  <Star />
                  {item.favorite
                    ? "Remover dos favoritos"
                    : "Marcar como favorito"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={first || !canDrag}
                  onClick={() => onAction("up")}
                >
                  <ArrowUp />
                  Mover para cima
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={last || !canDrag}
                  onClick={() => onAction("down")}
                >
                  <ArrowDown />
                  Mover para baixo
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <FolderInput />
                    Mover para categoria
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuGroup>
                      {sections.map((section) => (
                        <DropdownMenuItem
                          key={section.id}
                          disabled={section.id === item.dashboardSectionId}
                          onClick={() => onAction(`move:${section.id}`)}
                        >
                          {section.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {sortable.isDragging && (
        <div className="space-drop-preview" aria-hidden="true">
          Soltar aqui
        </div>
      )}
    </li>
  );
}
function CategoryMenu({
  section,
  first,
  last,
  disabled,
  onAction,
}: {
  section: Section;
  first: boolean;
  last: boolean;
  disabled: boolean;
  onAction: (action: "rename" | "remove" | "up" | "down") => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-touch"
          disabled={disabled}
          aria-label={`Opções da categoria ${section.name}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onAction("rename")}>
            <Pencil />
            Renomear categoria
          </DropdownMenuItem>
          <DropdownMenuItem disabled={first} onClick={() => onAction("up")}>
            <ArrowUp />
            Mover categoria para cima
          </DropdownMenuItem>
          <DropdownMenuItem disabled={last} onClick={() => onAction("down")}>
            <ArrowDown />
            Mover categoria para baixo
          </DropdownMenuItem>
          {!section.isDefault && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onAction("remove")}>
                <Trash2 />
                Remover categoria
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
function CategoryDialog({
  section,
  pending,
  error,
  onClose,
  onSave,
}: {
  section?: Section;
  pending: boolean;
  error?: Error;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSave(
      String(new FormData(event.currentTarget).get("category-name")),
    );
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {section ? "Renomear categoria" : "Nova categoria"}
          </DialogTitle>
          <DialogDescription>
            O nome aparece como subtítulo entre seus links.
          </DialogDescription>
        </DialogHeader>
        <form id="space-category-form" onSubmit={submit}>
          <FieldGroup>
            <TextField
              field="category-name"
              label="Nome da categoria"
              placeholder="Confira também"
              defaultValue={section?.name}
              required
              maxLength={60}
            />
            {error && <Failure error={error} />}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form="space-category-form" disabled={pending}>
            {pending ? <Busy>Salvando</Busy> : "Salvar categoria"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
