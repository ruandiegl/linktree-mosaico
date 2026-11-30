import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/common";
import { useApi } from "@/lib/api";
import type { Section, Tag } from "@/lib/types";
export type LinkFilterValue = {
  sectionId: string;
  tagIds: string[];
  featured: boolean;
};
export function LinkFilters({
  personal,
  sections,
  value,
  onChange,
}: {
  personal: boolean;
  sections: Section[];
  value: LinkFilterValue;
  onChange: (value: LinkFilterValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const tags = useApi<Tag[]>(
    ["filter-tags", personal ? "personal" : "official"],
    personal ? "/me/tags" : "/catalog/tags",
    open,
  );
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <SlidersHorizontal data-icon="inline-start" />
        Filtros
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encontrar os links certos</DialogTitle>
            <DialogDescription>
              Combine busca, grupo e tags para refinar a lista.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {!personal && (
              <>
                <Choice
                  label="Grupo do catálogo"
                  value={value.sectionId || "all"}
                  options={[
                    { value: "all", label: "Todos os grupos" },
                    ...sections.map((section) => ({
                      value: section.id,
                      label: section.name,
                    })),
                  ]}
                  onChange={(sectionId) =>
                    onChange({
                      ...value,
                      sectionId: sectionId === "all" ? "" : sectionId,
                    })
                  }
                />
                <Field>
                  <FieldLabel>Destaques</FieldLabel>
                  <ToggleGroup
                    type="single"
                    value={value.featured ? "featured" : "all"}
                    onValueChange={(selected) => {
                      if (selected)
                        onChange({
                          ...value,
                          featured: selected === "featured",
                        });
                    }}
                    aria-label="Filtrar destaques"
                  >
                    <ToggleGroupItem value="all">
                      Todos os links
                    </ToggleGroupItem>
                    <ToggleGroupItem value="featured">
                      Só destaques
                    </ToggleGroupItem>
                  </ToggleGroup>
                </Field>
              </>
            )}
            {!!tags.data?.length && (
              <Field>
                <FieldLabel>Tags, combinadas entre si</FieldLabel>
                <ToggleGroup
                  type="multiple"
                  value={value.tagIds}
                  onValueChange={(tagIds) => onChange({ ...value, tagIds })}
                  className="flex-wrap"
                  aria-label="Filtrar tags"
                >
                  {tags.data.map((tag) => (
                    <ToggleGroupItem key={tag.id} value={tag.id}>
                      {tag.name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                onChange({ sectionId: "", tagIds: [], featured: false })
              }
            >
              Limpar filtros
            </Button>
            <Button onClick={() => setOpen(false)}>Ver resultados</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
