import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Plus, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LinkCard } from "@/components/link-card";
import { LinkEditor } from "@/components/link-editor";
import { CatalogTools } from "@/components/catalog-tools";
import { CatalogOrder } from "@/components/catalog-order";
import { LinkFilters, type LinkFilterValue } from "@/components/link-filters";
import { Blank, Loading, Failure } from "@/components/common";
import { api, useApi, refreshData } from "@/lib/api";
import type { Dashboard, LinkRecord, Page, Section } from "@/lib/types";

export function CatalogPage({
  personal = false,
  administrative = false,
  publicPage = false,
}: {
  personal?: boolean;
  administrative?: boolean;
  publicPage?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState("active");
  const [cursor, setCursor] = useState("");
  const [editor, setEditor] = useState<LinkRecord | "new">();
  const [filters, setFilters] = useState<LinkFilterValue>({
    sectionId: "",
    tagIds: [],
    featured: false,
  });
  const q = params.get("q") || "";
  const queryParams = new URLSearchParams({
    q,
    status: state,
    ...(publicPage ? { homepage: "true" } : {}),
    ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
    ...(filters.tagIds.length ? { tagIds: filters.tagIds.join(",") } : {}),
    ...(filters.featured ? { featured: "true" } : {}),
    ...(cursor ? { cursor } : {}),
  });
  const base = personal
    ? "/me/links"
    : administrative
      ? "/admin/catalog/links"
      : "/catalog/links";
  const query = useApi<Page<LinkRecord>>(
    ["links", base, queryParams.toString()],
    `${base}?${queryParams}`,
  );
  const sections = useApi<Section[]>(
    ["catalog-sections"],
    "/catalog/sections",
    !personal,
  );
  const dashboard = useApi<Dashboard>(["dashboard"], "/me/dashboard");
  async function run(
    path: string,
    method: string,
    body: unknown,
    message: string,
  ) {
    try {
      await api(path, method, body);
      await refreshData();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  function favorite(link: LinkRecord) {
    const existing = dashboard.data?.items.find(
      (item) =>
        item.catalogLinkId === link.id || item.personalLinkId === link.id,
    );
    return existing
      ? run(
          `/me/dashboard/items/${existing.id}`,
          "PATCH",
          { favorite: !existing.favorite, version: dashboard.data!.version },
          existing.favorite
            ? "Removido dos favoritos."
            : "Adicionado aos favoritos.",
        )
      : run(
          "/me/dashboard/items",
          "POST",
          {
            [personal ? "personalLinkId" : "catalogLinkId"]: link.id,
            favorite: true,
          },
          "Adicionado aos favoritos.",
        );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="greeting">
            {publicPage
              ? "Página pública"
              : personal
                ? "Sua coleção particular"
                : administrative
                  ? "Administração"
                  : "Mosaico Labs"}
          </p>
          <h1>
            {publicPage
              ? "Links da página pública"
              : personal
                ? "Links que são só seus."
                : administrative
                  ? "Catálogo da empresa"
                  : "Encontre o próximo caminho."}
          </h1>
          <p className="text-muted-foreground">
            {publicPage
              ? "Adicione os links da página, escolha os ícones e controle o que os visitantes podem ver."
              : personal
                ? "Guarde o que importa, sem compartilhar com o restante da equipe."
                : administrative
                  ? "Mantenha os recursos oficiais organizados e atualizados."
                  : "As ferramentas e os recursos que conectam nossa equipe."}
          </p>
        </div>
        {(personal || administrative) && (
          <Button size="lg" onClick={() => setEditor("new")}>
            <Plus data-icon="inline-start" />
            {publicPage
              ? "Adicionar link à página"
              : administrative
                ? "Adicionar link oficial"
                : "Adicionar link"}
          </Button>
        )}
      </div>
      {administrative && (
        <>
          <CatalogTools />
          <CatalogOrder />
        </>
      )}
      <div className="workspace-toolbar">
        <InputGroup className="max-w-md">
          <InputGroupInput
            aria-label="Buscar links"
            placeholder={
              personal
                ? "Buscar na minha biblioteca…"
                : "Buscar por nome, descrição ou endereço…"
            }
            value={q}
            onChange={(event) => {
              setCursor("");
              setParams(event.target.value ? { q: event.target.value } : {});
            }}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <LinkFilters
          personal={personal}
          sections={sections.data || []}
          value={filters}
          onChange={(value) => {
            setFilters(value);
            setCursor("");
          }}
        />
        {(personal || administrative) && (
          <ToggleGroup
            type="single"
            value={state}
            onValueChange={(value) => {
              if (value) {
                setState(value);
                setCursor("");
              }
            }}
            aria-label="Estado dos links"
          >
            <ToggleGroupItem value="active">Ativos</ToggleGroupItem>
            <ToggleGroupItem value="archived">Arquivados</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : !query.data?.data.length ? (
        <Blank
          title={
            q
              ? "Nenhum link encontrado"
              : state === "archived"
                ? "Nenhum link arquivado"
                : "Seu próximo atalho começa aqui"
          }
          description={
            q
              ? "Experimente outro termo de busca."
              : "Adicione os recursos que você quer encontrar por aqui."
          }
        />
      ) : (
        <>
          <p className="result-count">
            {query.data.total}{" "}
            {query.data.total === 1 ? "link disponível" : "links disponíveis"}
          </p>
          {(personal ? [{ id: "", name: "" }] : sections.data || []).map(
            (section) => {
              const links = query.data!.data.filter(
                (link) => personal || link.sectionId === section.id,
              );
              if (!links.length) return null;
              return (
                <section className="link-section" key={section.id}>
                  {section.name && (
                    <div className="section-heading">
                      <h2>{section.name}</h2>
                    </div>
                  )}
                  <div className="links-grid">
                    {links.map((link) => {
                      const item = dashboard.data?.items.find(
                        (item) =>
                          item.catalogLinkId === link.id ||
                          item.personalLinkId === link.id,
                      );
                      return (
                        <div key={link.id}>
                          <LinkCard
                            link={link}
                            personal={personal}
                            favorite={item?.favorite}
                            included={!!item}
                            published={
                              publicPage
                                ? link.visibility === "PUBLIC"
                                : undefined
                            }
                            onFavorite={
                              publicPage ? undefined : () => void favorite(link)
                            }
                            onAdd={
                              state !== "archived" && !publicPage
                                ? () =>
                                    void run(
                                      "/me/dashboard/items",
                                      "POST",
                                      {
                                        [personal
                                          ? "personalLinkId"
                                          : "catalogLinkId"]: link.id,
                                      },
                                      "Link adicionado ao painel.",
                                    )
                                : undefined
                            }
                            onEdit={
                              personal || administrative
                                ? () => setEditor(link)
                                : undefined
                            }
                            onArchive={
                              (personal || administrative) &&
                              state !== "archived"
                                ? () =>
                                    void run(
                                      `${base}/${link.id}/archive`,
                                      "POST",
                                      { version: link.version },
                                      "Link arquivado. Suas preferências foram preservadas.",
                                    )
                                : undefined
                            }
                          />
                          {state === "archived" && (
                            <Button
                              variant="outline"
                              className="mt-3 w-full"
                              onClick={() =>
                                void run(
                                  `${base}/${link.id}/restore`,
                                  "POST",
                                  { version: link.version },
                                  "Link restaurado.",
                                )
                              }
                            >
                              <ArchiveRestore data-icon="inline-start" />
                              Restaurar link
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            },
          )}
          <div className="flex items-center gap-3">
            {cursor && (
              <Button variant="outline" onClick={() => setCursor("")}>
                Primeira página
              </Button>
            )}
            {query.data.nextCursor && (
              <Button
                variant="outline"
                onClick={() => setCursor(query.data!.nextCursor!)}
              >
                Próxima página
              </Button>
            )}
          </div>
        </>
      )}
      <LinkEditor
        key={editor === "new" ? "new" : editor?.id || "closed"}
        open={!!editor}
        onClose={() => setEditor(undefined)}
        link={editor === "new" ? undefined : editor}
        official={administrative}
        publicDefaults={publicPage}
        sections={personal ? dashboard.data?.sections : sections.data}
      />
    </>
  );
}
