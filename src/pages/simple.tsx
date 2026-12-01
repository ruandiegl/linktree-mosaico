import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Menu,
  UserRound,
  Sun,
  Moon,
  Pencil,
  Link2,
  Star,
  Palette,
  Building2,
  Settings,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CookieNotice, CookiePreferencesButton } from "@/components/cookies";
import { LoginForm } from "@/components/login-form";
import { Blank, Failure, Loading } from "@/components/common";
import { api, ApiError, queryClient, useApi } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { WorkspaceTheme } from "@/components/workspace-theme";
import { LinkTile } from "@/components/link-tile";
import { IdentityHeader } from "@/components/identity-header";
import type { Dashboard, Profile } from "@/lib/types";

type HomeLink = {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  featured?: boolean;
};
type Home = {
  brand: {
    name: string;
    description: string;
    logoUrl: string;
    logoLightUrl: string;
  };
  links: HomeLink[];
};
export function useSession() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      try {
        return await api<Profile>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    refetchInterval: 60000,
  });
}

export function SimpleShell({ profile }: { profile?: Profile | null }) {
  const [menu, setMenu] = useState(false);
  const [login, setLogin] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = useTheme();
  useEffect(() => {
    setMenu(false);
    setLogin(false);
  }, [pathname]);
  const portal = profile?.context === "PORTAL";
  const personal =
    portal &&
    (/^\/meu-espaco(\/|$)/.test(pathname) ||
      ["/favoritos", "/aparencia", "/meus-links"].includes(pathname));
  const dashboard = useApi<Dashboard>(["dashboard"], "/me/dashboard", personal);
  const [themePending, setThemePending] = useState(false);
  async function toggleTheme() {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (!personal) {
      setTheme(next);
      return;
    }
    if (!dashboard.data) return;
    setThemePending(true);
    try {
      await api("/me/dashboard", "PATCH", {
        version: dashboard.data.version,
        mode: next,
      });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setThemePending(false);
    }
  }
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      queryClient.clear();
      setMenu(false);
      navigate("/");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  const links = [
    { to: "/", label: "Links da Mosaico", icon: Building2 },
    { to: "/meu-espaco", label: "Meu espaço", icon: Link2 },
    { to: "/meu-espaco/editar", label: "Editar meu espaço", icon: Pencil },
    { to: "/favoritos", label: "Favoritos", icon: Star },
    { to: "/empresa", label: "Todos os links da empresa", icon: Building2 },
    { to: "/meus-links", label: "Meus links", icon: Link2 },
    { to: "/aparencia", label: "Aparência", icon: Palette },
  ];
  return (
    <div className="linktree-shell">
      {profile && <WorkspaceTheme profile={profile} personal={personal} />}
      <a href="#main" className="skip-link">
        Ir para o conteúdo
      </a>
      <header className="linktree-header">
        <div>
          {portal && (
            <Sheet open={menu} onOpenChange={setMenu}>
              <SheetTrigger asChild>
                <Button
                  variant="utility"
                  size="icon-touch"
                  aria-label="Abrir menu"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="linktree-menu">
                <SheetHeader>
                  <SheetTitle>Seu espaço</SheetTitle>
                  <SheetDescription>
                    Seus atalhos e ajustes, quando precisar.
                  </SheetDescription>
                </SheetHeader>
                <nav aria-label="Menu principal">
                  {links.map(({ to, label, icon: Icon }) => (
                    <SheetClose asChild key={to}>
                      <Link
                        aria-current={pathname === to ? "page" : undefined}
                        to={to}
                      >
                        <Icon />
                        {label}
                      </Link>
                    </SheetClose>
                  ))}
                  {["OWNER", "ADMIN", "EDITOR"].includes(
                    profile?.role || "",
                  ) && (
                    <>
                      <span className="menu-section">Administração</span>
                      <SheetClose asChild>
                        <Link to="/admin/catalogo">
                          <Settings />
                          Gerenciar links da empresa
                        </Link>
                      </SheetClose>
                      {["OWNER", "ADMIN"].includes(profile?.role || "") && (
                        <SheetClose asChild>
                          <Link to="/admin/membros">
                            <UserRound />
                            Pessoas e convites
                          </Link>
                        </SheetClose>
                      )}
                    </>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="utility"
            size="icon-touch"
            disabled={themePending}
            aria-label={
              resolvedTheme === "dark"
                ? "Ativar tema claro"
                : "Ativar tema escuro"
            }
            onClick={() => void toggleTheme()}
          >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
          </Button>
          {profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="utility"
                  size="icon-touch"
                  aria-label="Minha conta"
                >
                  <Avatar className="size-7">
                    <AvatarFallback>
                      {profile.displayName.slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{profile.displayName}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to={portal ? "/minha-conta" : "/gestao"}>
                      <UserRound />
                      {portal ? "Minha conta" : "Gestão técnica"}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void logout()}>
                    <LogOut />
                    Sair da conta
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              variant="utility"
              size="icon-touch"
              aria-label="Entrar na minha conta"
              onClick={() => setLogin(true)}
            >
              <UserRound />
            </Button>
          )}
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className={cn(
          "linktree-main",
          !["/", "/meu-espaco", "/meu-espaco/editar", "/favoritos"].includes(
            pathname,
          ) && "linktree-secondary",
        )}
      >
        <Outlet />
      </main>
      <footer className="linktree-footer">
        <Link to="/">Mosaico &amp; Co.</Link>
        <CookiePreferencesButton />
        <CookieNotice compact />
      </footer>
      <Dialog open={login} onOpenChange={setLogin}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Entre na sua conta</DialogTitle>
            <DialogDescription>
              Organize seus links em um espaço só seu.
            </DialogDescription>
          </DialogHeader>
          <LoginForm onSuccess={() => setLogin(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function LinkRow({
  link,
  publicAsset = false,
}: {
  link: HomeLink;
  publicAsset?: boolean;
}) {
  return (
    <li>
      <LinkTile link={link} publicAsset={publicAsset} />
    </li>
  );
}
export function CompanyHome({ profile }: { profile?: Profile | null }) {
  const portal = profile?.context === "PORTAL";
  const query = useQuery({
    queryKey: ["home", portal ? profile.membershipId : "public"],
    queryFn: () =>
      api<Home>(
        portal ? "/organization/home" : "/public/home",
        "GET",
        undefined,
        portal,
      ),
    refetchInterval: 30000,
  });
  if (query.isPending) return <Loading />;
  if (query.error || !query.data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  const { brand, links } = query.data;
  const demo = links.some((link) => {
    try {
      return new URL(link.url).hostname === "example.com";
    } catch {
      return false;
    }
  });
  return (
    <section className="linktree-page">
      <IdentityHeader {...brand} />
      {links.length ? (
        <ul className="linktree-links" aria-label="Links da Mosaico">
          {links.map((link) => (
            <LinkRow key={link.id} link={link} publicAsset={!portal} />
          ))}
        </ul>
      ) : (
        <Blank
          title="Nossos links chegam em breve"
          description="Estamos preparando os principais canais da Mosaico."
        />
      )}
      {demo && (
        <p className="demo-caption">
          Links de demonstração · em breve, nossos canais oficiais.
        </p>
      )}
    </section>
  );
}
