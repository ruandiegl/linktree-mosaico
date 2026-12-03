import { useState } from "react";
import { Plus } from "lucide-react";
import { useApi, api, ApiError } from "@/lib/api";
import { normalizeText } from "@/lib/space";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Choice, Blank, Failure, Loading } from "@/components/common";
import { FieldGroup } from "@/components/ui/field";
import type { Dashboard } from "@/lib/types";

type Saved = {
  id: string;
  title: string;
  description: string;
  url: string;
  personal: boolean;
};
export function SavedLinkPicker({
  dashboard,
  onSaved,
  onClose,
}: {
  dashboard: Dashboard;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const links = useApi<Saved[]>(["home-saved", dashboard.id], "/me/home/saved");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(
    dashboard.sections.find((s) => s.isDefault)!.id,
  );
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState<Error>();
  const [limit, setLimit] = useState(40);
  const [version] = useState(dashboard.version);
  if (links.isPending) return <Loading />;
  if (links.error || !links.data)
    return <Failure error={links.error} retry={() => void links.refetch()} />;
  const filtered = links.data.filter((link) =>
    normalizeText(`${link.title} ${link.description} ${link.url}`).includes(
      normalizeText(search),
    ),
  );
  async function restore(link: Saved) {
    if (pending) return;
    setPending(link.id);
    setError(undefined);
    try {
      await api("/me/home/items", "POST", {
        version,
        dashboardSectionId: category,
        ...(link.personal
          ? { personalLinkId: link.id }
          : { catalogLinkId: link.id }),
      });
      await onSaved();
      onClose();
    } catch (error) {
      setError(error as ApiError);
    } finally {
      setPending(undefined);
    }
  }
  return (
    <FieldGroup>
      <Input
        aria-label="Pesquisar links salvos"
        placeholder="Pesquisar links salvos…"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setLimit(40);
        }}
      />
      <Choice
        label="Adicionar na categoria"
        value={category}
        onChange={setCategory}
        options={dashboard.sections.map((s) => ({
          value: s.id,
          label: s.name,
        }))}
      />
      {error && <Failure error={error} />}
      <ul className="saved-links-list">
        {filtered.slice(0, limit).map((link) => (
          <li key={link.id}>
            <div>
              <strong>{link.title}</strong>
              <p>{link.description || link.url}</p>
            </div>
            <Button
              variant="outline"
              size="icon-touch"
              aria-label={`Adicionar ${link.title}`}
              disabled={!!pending}
              onClick={() => void restore(link)}
            >
              <Plus />
            </Button>
          </li>
        ))}
      </ul>
      {!filtered.length && (
        <Blank
          title="Nenhum link salvo encontrado"
          description="Crie um novo link ou tente outro termo."
        />
      )}
      {filtered.length > limit && (
        <Button variant="ghost" onClick={() => setLimit((value) => value + 40)}>
          Mostrar mais
        </Button>
      )}
    </FieldGroup>
  );
}
