import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/pages/simple";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ManagementHeader({
  title,
  description,
  children,
  embedded = false,
}: {
  title: string;
  description: string;
  children?: ReactNode;
  embedded?: boolean;
}) {
  const { data: profile } = useSession();
  const { resolvedTheme } = useTheme();
  const logo = profile?.organization?.theme.logoAssetId;
  return (
    <header
      className={cn(
        "management-heading",
        embedded && "management-heading-embedded",
      )}
    >
      {!embedded && (
        <Link
          to="/"
          className={cn(
            "management-brand",
            !logo && resolvedTheme === "light" && "management-brand-on-orange",
          )}
          aria-label="Voltar à página inicial"
        >
          <img
            src={logo ? `/api/v1/assets/${logo}` : "/brand/mosaico-logo.svg"}
            alt={profile?.organization?.name || "Mosaico & Co."}
            width="180"
            height="44"
          />
        </Link>
      )}
      {embedded ? <h2>{title}</h2> : <h1>{title}</h1>}
      <p>{description}</p>
      {children && <div className="management-actions">{children}</div>}
    </header>
  );
}

export function ManagementSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="management-section">
      <header className="management-section-heading">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </header>
      {children}
    </section>
  );
}

export function ManagementMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="utility" size="icon-touch" aria-label={label}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>{children}</DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
