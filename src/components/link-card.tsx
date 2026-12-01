import type { CSSProperties, ReactNode } from "react";
import {
  Star,
  Plus,
  Check,
  MoreHorizontal,
  ExternalLink,
  Pencil,
  Archive,
  Trash2,
  ArrowUp,
  ArrowDown,
  FolderInput,
  GripVertical,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardAction,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { linkIcon } from "@/components/common";
import type { Item, LinkRecord } from "@/lib/types";
import { cn } from "@/lib/utils";
export function LinkCard({
  link,
  item,
  personal,
  editing,
  favorite,
  published,
  included,
  onFavorite,
  onAdd,
  onEdit,
  onArchive,
  onRemove,
  onMove,
  onBefore,
  onAfter,
  dragHandle,
}: {
  link: LinkRecord;
  item?: Item;
  personal?: boolean;
  editing?: boolean;
  favorite?: boolean;
  published?: boolean;
  included?: boolean;
  onFavorite?: () => void;
  onAdd?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onRemove?: () => void;
  onMove?: () => void;
  onBefore?: () => void;
  onAfter?: () => void;
  dragHandle?: ReactNode;
}) {
  const Icon = linkIcon(item?.styleOverrides.icon || link.icon);
  const style = { ...link.style, ...item?.styleOverrides };
  const target = link.url.startsWith("mailto:") ? undefined : "_blank";
  const variables = {
    ...(style.border ? { border: `1px solid ${style.border}` } : {}),
    ...(style.radius
      ? {
          borderRadius: { soft: ".85rem", square: ".3rem", round: "1.4rem" }[
            style.radius
          ],
        }
      : {}),
    ...(style.shadow
      ? {
          boxShadow: {
            none: "none",
            soft: "0 3px 10px #00000012",
            raised: "0 8px 24px #00000020",
          }[style.shadow],
        }
      : {}),
    ...(style.background || style.color
      ? {
          "--card": style.background || "#ffffff",
          "--card-foreground": style.color || "#183c30",
          "--foreground": style.color || "#183c30",
          "--muted-foreground": style.color || "#183c30",
          "--accent-foreground": style.color || "#183c30",
          "--muted": `color-mix(in srgb,${style.background || "#ffffff"},black 6%)`,
          "--accent": `color-mix(in srgb,${style.background || "#ffffff"},black 6%)`,
        }
      : {}),
  } as CSSProperties;
  const domain = link.url.startsWith("mailto:")
    ? link.url.slice(7)
    : new URL(link.url).host.replace(/^www\./, "");
  return (
    <Card
      className={cn("link-card", editing && "link-card-editing")}
      style={variables}
    >
      <CardHeader>
        <div className="link-symbol">
          {(item?.styleOverrides.icon || link.icon).startsWith("asset:") ? (
            <img
              className="size-7 object-contain"
              src={`/api/v1/assets/${(item?.styleOverrides.icon || link.icon).slice(6)}`}
              alt=""
            />
          ) : (
            <Icon aria-hidden="true" />
          )}
        </div>
        <CardAction className="flex items-center gap-1">
          {editing && dragHandle}
          {onFavorite && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${favorite ? "Desfavoritar" : "Favoritar"} ${link.title}`}
              aria-pressed={!!favorite}
              onClick={onFavorite}
            >
              <Star
                data-icon="inline-start"
                fill={favorite ? "currentColor" : "none"}
              />
            </Button>
          )}
          {(onEdit || onRemove || onArchive || editing) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Opções de ${link.title}`}
                >
                  <MoreHorizontal data-icon="inline-start" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  {onEdit && (
                    <DropdownMenuItem onSelect={onEdit}>
                      <Pencil />
                      Editar {item ? "cartão" : "link"}
                    </DropdownMenuItem>
                  )}
                  {onMove && (
                    <DropdownMenuItem onSelect={onMove}>
                      <FolderInput />
                      Mover para grupo
                    </DropdownMenuItem>
                  )}
                  {onBefore && (
                    <DropdownMenuItem onSelect={onBefore}>
                      <ArrowUp />
                      Mover antes
                    </DropdownMenuItem>
                  )}
                  {onAfter && (
                    <DropdownMenuItem onSelect={onAfter}>
                      <ArrowDown />
                      Mover depois
                    </DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
                {(onRemove || onArchive) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      {onRemove && (
                        <DropdownMenuItem onSelect={onRemove}>
                          <Trash2 />
                          Remover do painel
                        </DropdownMenuItem>
                      )}
                      {onArchive && (
                        <DropdownMenuItem onSelect={onArchive}>
                          <Archive />
                          Arquivar link
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </CardAction>
        <CardTitle>
          <a
            href={link.url}
            target={target}
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="link-title"
          >
            {item?.labelOverride || link.title}
            <ExternalLink aria-hidden="true" />
          </a>
        </CardTitle>
        <CardDescription>{link.description}</CardDescription>
      </CardHeader>
      <CardContent className="min-h-0">
        {link.featured && !personal && (
          <Badge variant="secondary" className="mb-2">
            Em destaque
          </Badge>
        )}
        <span className="link-domain">{domain}</span>
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <Badge variant="outline">
          {published !== undefined
            ? published
              ? "Publicado para visitantes"
              : "Oculto para visitantes"
            : personal
              ? "Pessoal"
              : "Oficial da empresa"}
        </Badge>
        {onAdd && (
          <Button variant="ghost" size="sm" onClick={onAdd} disabled={included}>
            {included ? (
              <Check data-icon="inline-start" />
            ) : (
              <Plus data-icon="inline-start" />
            )}
            {included ? "No painel" : "Adicionar"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
export function DragGrip(props: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="ghost" size="icon" aria-label="Arrastar cartão" {...props}>
      <GripVertical data-icon="inline-start" />
    </Button>
  );
}
