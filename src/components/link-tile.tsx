import type { CSSProperties, HTMLAttributes } from "react";
import { ChevronRight, GripVertical } from "lucide-react";
import {
  Item,
  ItemMedia,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
} from "@/components/ui/item";
import { linkIcon } from "@/components/common";
import { buttonForeground } from "@/lib/contrast";
import type { CardStyle } from "@/lib/types";
import { captureLinkClick, type PublicLinkAnalytics } from "@/lib/analytics";
export type LinkTileData = {
  id?: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  featured?: boolean;
};
export function LinkTile({
  link,
  style,
  compact = false,
  publicAsset = false,
  interactive = true,
  dragProps,
  favoriteSpace = false,
  showArrow = true,
  analytics,
}: {
  link: LinkTileData;
  style?: CardStyle;
  compact?: boolean;
  publicAsset?: boolean;
  interactive?: boolean;
  dragProps?: HTMLAttributes<HTMLDivElement>;
  favoriteSpace?: boolean;
  showArrow?: boolean;
  analytics?: PublicLinkAnalytics;
}) {
  const name = style?.icon || link.icon;
  const Icon = linkIcon(name);
  const custom: CSSProperties = {
    background: style?.background || (style?.color ? "#ffffff" : undefined),
    color:
      style?.color ||
      (style?.background ? buttonForeground(style.background) : undefined),
    borderColor: style?.border,
    borderRadius: style?.radius
      ? { square: "3px", soft: "10px", round: "24px" }[style.radius]
      : undefined,
    boxShadow: style?.shadow
      ? {
          none: "none",
          soft: "0 3px 10px #00000012",
          raised: "0 8px 24px #00000020",
        }[style.shadow]
      : undefined,
  };
  const content = (
    <>
      <ItemMedia variant="linktree" aria-hidden="true">
        {name.startsWith("asset:") ? (
          <img
            src={`/api/v1/${publicAsset ? "public/" : ""}assets/${name.slice(6)}`}
            alt=""
            width="24"
            height="24"
          />
        ) : (
          <Icon />
        )}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{link.title}</ItemTitle>
        {link.description && (
          <ItemDescription>{link.description}</ItemDescription>
        )}
      </ItemContent>
      {(!interactive || showArrow) && (
        <ItemActions aria-hidden="true" style={{ color: custom.color }}>
          {interactive ? <ChevronRight /> : <GripVertical />}
        </ItemActions>
      )}
    </>
  );
  const email = link.url.startsWith("mailto:");
  return (
    <Item
      variant={link.featured ? "featured" : "linktree"}
      size="linktree"
      asChild
      data-custom-palette={!!(style?.background || style?.color)}
      data-compact={compact}
      data-has-favorite={favoriteSpace}
      style={custom}
    >
      {interactive ? (
        <a
          href={link.url}
          data-analytics-link={
            link.id && (publicAsset || analytics) ? "" : undefined
          }
          onClick={() =>
            link.id &&
            (publicAsset || analytics) &&
            captureLinkClick(link.id, "public", analytics)
          }
          target={email ? undefined : "_blank"}
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          aria-label={`${link.title} (${email ? "abrir email" : "abre em nova aba"})`}
        >
          {content}
        </a>
      ) : (
        <div {...dragProps}>{content}</div>
      )}
    </Item>
  );
}
