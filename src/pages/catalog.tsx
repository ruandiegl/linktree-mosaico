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
import { LinkTile } from "@/components/link-tile";
import { ManagementHeader, ManagementMenu } from "@/components/management";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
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
      <ManagementHeader
        embedded={publicPage}
        title={
          publicPage
            ? "Links e categorias"
            : personal
              ? "Meus links"
              : "Catálogo da empresa"
        }
        description={
          publicPage
            ? "Escolha o que seus visitantes podem ver."
            : "Os recursos oficiais da Mosaico, organizados por categoria."
        }
      >
        {(personal || administrative) && (
          <Button onClick={() => setEditor("new")}>
            <Plus data-icon="inline-start" />
            Adicionar link
          </Button>
        )}
      </ManagementHeader>
      {administrative && (
        <div className="management-organize">
          <CatalogTools />
          <CatalogOrder />
        </div>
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
                  <ul
                    className="management-link-list"
                    aria-label={"Links de " + (section.name || "sua coleção")}
                  >
                    {links.map((link) => {
                      const item = dashboard.data?.items.find(
                        (item) =>
                          item.catalogLinkId === link.id ||
                          item.personalLinkId === link.id,
                      );
                      return (
                        <li key={link.id}>
                          <div className="management-link">
                            <LinkTile
                              link={link}
                              style={link.style}
                              showArrow={false}
                            />
                            <div className="management-link-actions">
                              <ManagementMenu label={"Opções de " + link.title}>
                                {!publicPage && (
                                  <DropdownMenuItem
                                    onSelect={() => void favorite(link)}
                                  >
                                    {item?.favorite
                                      ? "Remover dos favoritos"
                                      : "Favoritar link"}
                                  </DropdownMenuItem>
                                )}
                                {!publicPage && state !== "archived" && (
                                  <DropdownMenuItem
                                    disabled={!!item}
                                    onSelect={() =>
                                      void run(
                                        "/me/dashboard/items",
                                        "POST",
                                        {
                                          [personal
                                            ? "personalLinkId"
                                            : "catalogLinkId"]: link.id,
                                        },
                                        "Link adicionado ao seu espaço.",
                                      )
                                    }
                                  >
                                    {item
                                      ? "Já está no seu espaço"
                                      : "Adicionar ao meu espaço"}
                                  </DropdownMenuItem>
                                )}
                                {(personal || administrative) && (
                                  <DropdownMenuItem
                                    onSelect={() => setEditor(link)}
                                  >
                                    Editar link
                                  </DropdownMenuItem>
                                )}
                                {(personal || administrative) &&
                                  (state === "archived" ? (
                                    <DropdownMenuItem
                                      onSelect={() =>
                                        void run(
                                          base + "/" + link.id + "/restore",
                                          "POST",
                                          { version: link.version },
                                          "Link restaurado.",
                                        )
                                      }
                                    >
                                      <ArchiveRestore />
                                      Restaurar link
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem
                                      onSelect={() =>
                                        void run(
                                          base + "/" + link.id + "/archive",
                                          "POST",
                                          { version: link.version },
                                          "Link arquivado. Suas preferências foram preservadas.",
                                        )
                                      }
                                    >
                                      Arquivar link
                                    </DropdownMenuItem>
                                  ))}
                              </ManagementMenu>
                            </div>
                          </div>
                          {publicPage && (
                            <div className="management-link-status">
                              <Badge variant="outline">
                                {link.visibility === "PUBLIC"
                                  ? "Publicado para visitantes"
                                  : "Oculto para visitantes"}
                              </Badge>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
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
