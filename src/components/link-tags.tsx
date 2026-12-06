import { Field, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TextField } from "@/components/common";
import { useApi } from "@/lib/api";
import type { Tag } from "@/lib/types";
export function LinkTags({
  official,
  value,
  onChange,
}: {
  official: boolean;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const tags = useApi<Tag[]>(
    ["editor-tags", official ? "official" : "personal"],
    official ? "/catalog/tags" : "/me/tags",
  );
  return (
    <>
      {!!tags.data?.length && (
        <Field>
          <FieldLabel>Tags</FieldLabel>
          <ToggleGroup
            type="multiple"
            value={value}
            onValueChange={(selected) => {
              if (selected.length <= 10) onChange(selected);
            }}
            aria-label="Tags do link"
            className="flex-wrap"
          >
            {tags.data.map((tag) => (
              <ToggleGroupItem key={tag.id} value={tag.id}>
                {tag.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
      )}
      <TextField
        field="newTag"
        label="Nova tag (opcional)"
        maxLength={30}
        disabled={value.length >= 10}
        description="Até dez tags por link. Tags pessoais só aparecem para você."
      />
    </>
  );
}
