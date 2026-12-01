import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Choice } from "@/components/common";
import { emptyFilters, type SpaceFilters } from "@/lib/space";
import type { Section } from "@/lib/types";
export function SpaceFilterBar({
  filters,
  onChange,
  sections,
}: {
  filters: SpaceFilters;
  onChange: (filters: SpaceFilters) => void;
  sections: Section[];
}) {
  const count =
    Number(filters.category !== "all") +
    Number(filters.favorite) +
    Number(filters.source !== "all") +
    Number(filters.sort !== "manual");
  return (
    <div className="space-filter-bar">
      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Pesquisar links"
          placeholder="Pesquisar nome, descrição ou endereço…"
          value={filters.search}
          onChange={(event) =>
            onChange({ ...filters, search: event.target.value })
          }
        />
        {filters.search && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label="Limpar pesquisa"
              onClick={() => onChange({ ...filters, search: "" })}
            >
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <Popover>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="min-h-11">
            <SlidersHorizontal data-icon="inline-start" />
            Filtros{count > 0 && <Badge variant="secondary">{count}</Badge>}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label="Filtrar links"
          align="end"
          className="max-h-[min(650px,var(--radix-popover-content-available-height))] w-[min(320px,calc(100vw-40px))] overflow-y-auto p-4"
        >
          <PopoverHeader>
            <PopoverTitle>Filtrar links</PopoverTitle>
          </PopoverHeader>
          <FieldGroup>
            <Choice
              label="Categoria"
              value={filters.category}
              onChange={(category) => onChange({ ...filters, category })}
              options={[
                { value: "all", label: "Todas as categorias" },
                ...sections.map((section) => ({
                  value: section.id,
                  label: section.name,
                })),
              ]}
            />
            <Field orientation="horizontal">
              <Switch
                id="space-favorites"
                checked={filters.favorite}
                onCheckedChange={(favorite) =>
                  onChange({ ...filters, favorite })
                }
              />
              <FieldLabel htmlFor="space-favorites">
                Somente favoritos
              </FieldLabel>
            </Field>
            <Field>
              <FieldLabel>Origem</FieldLabel>
              <ToggleGroup
                type="single"
                value={filters.source}
                onValueChange={(source) =>
                  source &&
                  onChange({
                    ...filters,
                    source: source as SpaceFilters["source"],
                  })
                }
                aria-label="Origem dos links"
              >
                <ToggleGroupItem value="all">Todos</ToggleGroupItem>
                <ToggleGroupItem value="personal">Meus links</ToggleGroupItem>
                <ToggleGroupItem value="official">Empresa</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field>
              <FieldLabel>Ordenar por</FieldLabel>
              <ToggleGroup
                type="single"
                orientation="vertical"
                className="w-full items-stretch"
                value={filters.sort}
                onValueChange={(sort) =>
                  sort &&
                  onChange({ ...filters, sort: sort as SpaceFilters["sort"] })
                }
                aria-label="Ordenação dos links"
              >
                {[
                  { value: "manual", label: "Minha ordem" },
                  { value: "newest", label: "Últimos adicionados" },
                  { value: "oldest", label: "Mais antigos" },
                  { value: "az", label: "Nome: A–Z" },
                  { value: "za", label: "Nome: Z–A" },
                ].map((option) => (
                  <ToggleGroupItem
                    key={option.value}
                    value={option.value}
                    className="justify-start"
                  >
                    {option.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Button
              variant="ghost"
              onClick={() => onChange({ ...emptyFilters })}
            >
              Limpar filtros
            </Button>
          </FieldGroup>
        </PopoverContent>
      </Popover>
    </div>
  );
}
