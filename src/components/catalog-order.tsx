import { useState } from "react";
import { ArrowUp, ArrowDown, ListOrdered } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Choice, Failure, Loading } from "@/components/common";
import { api, useApi, refreshData } from "@/lib/api";
type Entry = {
  id: string;
  name?: string;
  title?: string;
  sectionId?: string;
  archivedAt: string | null;
};
type Order = { version: number; sections: Entry[]; links: Entry[] };
export function CatalogOrder() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        className="mb-6 ml-2"
        variant="outline"
        onClick={() => setOpen(true)}
      >
        <ListOrdered data-icon="inline-start" />
        Ordem oficial
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ordem do catálogo</DialogTitle>
            <DialogDescription>
              A ordem é compartilhada com a empresa. Use os botões para mover os
              grupos e links.
            </DialogDescription>
          </DialogHeader>
          {open && <OrderForm close={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
function OrderForm({ close }: { close: () => void }) {
  const query = useApi<Order>(["catalog-order"], "/admin/catalog/order");
  const [draft, setDraft] = useState<Order>();
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  if (!draft && query.data) {
    setDraft(query.data);
    setSelected(query.data.sections.find((s) => !s.archivedAt)?.id || "");
  }
  if (query.error) return <Failure error={query.error} />;
  if (!draft) return <Loading />;
  function move(kind: "sections" | "links", id: string, offset: number) {
    setDraft((previous) => {
      if (!previous) return previous;
      const all = [...previous[kind]];
      const visible = all.filter(
        (row) =>
          !row.archivedAt &&
          (kind === "sections" || row.sectionId === selected),
      );
      const index = visible.findIndex((row) => row.id === id);
      const neighbor = visible[index + offset];
      if (!neighbor) return previous;
      const from = all.findIndex((row) => row.id === id),
        to = all.findIndex((row) => row.id === neighbor.id);
      [all[from], all[to]] = [all[to], all[from]];
      return { ...previous, [kind]: all };
    });
  }
  function rows(kind: "sections" | "links") {
    const entries = draft![kind].filter(
      (row) =>
        !row.archivedAt && (kind === "sections" || row.sectionId === selected),
    );
    return (
      <ol className="my-3 flex flex-col gap-2">
        {entries.map((entry, index) => (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-3"
          >
            <span className="min-w-0 break-words">
              {entry.name || entry.title}
            </span>
            <span className="flex shrink-0 gap-1">
              {[-1, 1].map((offset) => (
                <Button
                  key={offset}
                  variant="ghost"
                  size="icon"
                  disabled={
                    pending ||
                    (offset < 0 ? index === 0 : index === entries.length - 1)
                  }
                  aria-label={`Mover ${entry.name || entry.title} ${offset < 0 ? "antes" : "depois"}`}
                  onClick={() => move(kind, entry.id, offset)}
                >
                  {offset < 0 ? <ArrowUp /> : <ArrowDown />}
                </Button>
              ))}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <>
      <h3 className="font-semibold">Grupos</h3>
      {rows("sections")}
      <Choice
        label="Links do grupo"
        value={selected}
        onChange={setSelected}
        options={draft.sections
          .filter((s) => !s.archivedAt)
          .map((s) => ({ value: s.id, label: s.name! }))}
      />
      {rows("links")}
      {error && <Failure error={error} />}
      <DialogFooter>
        <Button
          variant="outline"
          onClick={() => {
            if (query.data) setDraft(query.data);
            setError(undefined);
          }}
        >
          Descartar alterações
        </Button>
        <Button
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError(undefined);
            try {
              await api("/admin/catalog/order", "PUT", {
                version: draft.version,
                sectionIds: draft.sections.map((s) => s.id),
                linkIds: draft.links.map((l) => l.id),
              });
              await refreshData();
              toast.success("Ordem oficial salva.");
              close();
            } catch (e) {
              setError(e as Error);
              await query.refetch();
            } finally {
              setPending(false);
            }
          }}
        >
          Salvar ordem
        </Button>
      </DialogFooter>
    </>
  );
}
