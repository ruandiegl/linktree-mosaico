import { useState } from "react";
import { useApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
export function usePagedApi<T>(key: string[], path: string) {
  const [page, setPage] = useState({ path, cursors: [""] });
  if (page.path !== path) setPage({ path, cursors: [""] });
  const cursors = page.path === path ? page.cursors : [""];
  const cursor = cursors[cursors.length - 1];
  const result = useApi<{
    data: T[];
    nextCursor?: string | null;
    total?: number;
  }>(
    [...key, cursor],
    `${path}${path.includes("?") ? "&" : "?"}cursor=${cursor}`,
  );
  return {
    ...result,
    pager:
      cursors.length === 1 && !result.data?.nextCursor ? null : (
        <nav
          className="my-5 flex flex-wrap items-center gap-3"
          aria-label="Paginação"
        >
          <Button
            variant="outline"
            disabled={cursors.length === 1 || result.isFetching}
            onClick={() => setPage({ path, cursors: cursors.slice(0, -1) })}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {cursors.length}
            {result.data?.total !== undefined
              ? ` · ${result.data.total} registros`
              : ""}
          </span>
          <Button
            variant="outline"
            disabled={!result.data?.nextCursor || result.isFetching}
            onClick={() =>
              setPage({ path, cursors: [...cursors, result.data!.nextCursor!] })
            }
          >
            Próxima
          </Button>
        </nav>
      ),
  };
}
