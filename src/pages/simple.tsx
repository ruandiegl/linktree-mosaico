import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Menu,
  UserRound,
  Sun,
  Moon,
  Monitor,
  Pencil,
  Check,
  Palette,
  Settings,
  LogOut,
  Globe,
  House,
  ShieldCheck,
  ChartNoAxesCombined,
} from "lucide-react";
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
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CookieNotice, CookiePreferencesButton } from "@/components/cookies";
import { LoginForm } from "@/components/login-form";
import { Blank, Failure, Loading } from "@/components/common";
import { api, ApiError, queryClient, useApi } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { HomeControls } from "@/lib/home-controls";
import { WorkspaceTheme } from "@/components/workspace-theme";
import { PageTransition } from "@/components/page-transition";
import { LinkTile } from "@/components/link-tile";
import { IdentityHeader } from "@/components/identity-header";
import type { CardStyle, Dashboard, Profile, Section } from "@/lib/types";
import type { SocialLink } from "@/lib/social-links";
import {
  captureUiInteraction,
  setAnalyticsOverlay,
  type PublicLinkAnalytics,
} from "@/lib/analytics";

type HomeLink = {
  id: string;
  createdAt?: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  style?: CardStyle;
  featured?: boolean;
};
type Home = {
  brand: {
    name: string;
    description: string;
    logoUrl: string;
    logoLightUrl: string;
    socialLinks: SocialLink[];
  };
  links: HomeLink[];
  categories: (Section & { itemIds: string[] })[];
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
  const [menu, setMenuState] = useState(false);
  function setMenu(open: boolean) {
    setAnalyticsOverlay("navigation", open);
    setMenuState(open);
  }
  const [login, setLoginState] = useState(false);
  function setLogin(open: boolean) {
    setAnalyticsOverlay("login", open);
    setLoginState(open);
  }
  useEffect(
    () => () => {
      for (const id of ["login", "account", "navigation"])
        setAnalyticsOverlay(id, false);
    },
    [],
  );
  const [editing, setEditing] = useState(false);
  const [editIntent, setEditIntent] = useState(false);
  const [favoriteIntent, setFavoriteIntent] = useState<string>();
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const portal = profile?.context === "PORTAL";
  const managementLinks =
    profile?.context === "PLATFORM"
      ? [
          { to: "/gestao", label: "Contas e credenciais", icon: UserRound },
          {
            to: "/gestao/seguranca",
            label: "Segurança e política",
            icon: ShieldCheck,
          },
        ]
      : portal && ["OWNER", "ADMIN", "EDITOR"].includes(profile?.role || "")
        ? [
            {
              to: "/admin/pagina-publica",
              label: "Página pública",
              icon: Globe,
            },
            ...(["OWNER", "ADMIN"].includes(profile?.role || "")
              ? [
                  {
                    to: "/admin/membros",
                    label: "Pessoas e convites",
                    icon: UserRound,
                  },
                  {
                    to: "/admin/organizacao",
                    label: "Organização",
                    icon: Settings,
                  },
                  {
                    to: "/admin/auditoria",
                    label: "Auditoria",
                    icon: ShieldCheck,
                  },
                ]
              : []),
          ]
        : [];
  const dashboard = useApi<Dashboard>(["dashboard"], "/me/dashboard", portal);
  const [themePending, setThemePending] = useState(false);
  useEffect(() => {
    setMenu(false);
    if (pathname !== "/") setEditing(false);
  }, [pathname]);
  useEffect(() => {
    if (location.state?.edit && profile !== undefined) {
      if (profile?.context === "PLATFORM") {
        navigate("/gestao", { replace: true });
        return;
      }
      if (portal) setEditing(true);
      else {
        setEditIntent(true);
        setLogin(true);
      }
      navigate("/", { replace: true, state: null });
    }
  }, [location.state, portal, navigate, profile]);
  useEffect(() => {
    if (!profile) setEditing(false);
  }, [profile]);
  function requestEdit() {
    captureUiInteraction("edit_requested");
    if (profile?.context === "PLATFORM") {
      navigate("/gestao");
      return;
    }
    if (!portal) {
      setEditIntent(true);
      setLogin(true);
      return;
    }
    if (pathname !== "/") {
      navigate("/", { state: { edit: true } });
      return;
    }
    setEditing((value) => !value);
  }
  async function chooseTheme(next: string) {
    captureUiInteraction("theme_changed", { value: next });
    if (!portal) {
      setTheme(next);
      return;
    }
    if (!dashboard.data || themePending) return;
    setThemePending(true);
    try {
      await api("/me/dashboard", "PATCH", {
        version: dashboard.data.version,
        mode: next,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
    } catch (error) {
      toast.error((error as Error).message);
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } finally {
      setThemePending(false);
    }
  }
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      setEditing(false);
      setFavoriteIntent(undefined);
      setEditIntent(false);
      queryClient.clear();
      queryClient.setQueryData(["profile"], null);
      navigate("/", { replace: true });
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  return (
    <HomeControls
      value={{
        editing: !!portal && editing && pathname === "/",
        setEditing,
        requestEdit,
        requestFavorite: (id) => {
          setFavoriteIntent(id);
          if (!portal) setLogin(true);
        },
        favoriteIntent,
        clearFavoriteIntent: () => setFavoriteIntent(undefined),
      }}
    >
      <div className="linktree-shell">
        {profile && <WorkspaceTheme profile={profile} personal={!!portal} />}
        <a href="#main" className="skip-link">
          Ir para o conteúdo
        </a>
        <header className="linktree-header">
          <div>
            {profile && (
              <Sheet
                open={menu}
                onOpenChange={(open) => {
                  setMenu(open);
                  if (open) captureUiInteraction("main_menu_opened");
                }}
              >
                <SheetTrigger asChild>
                  <Button
                    variant="utility"
                    size="icon-touch"
                    aria-label="Abrir menu"
                    data-analytics-control="main_menu_opened"
                  >
                    <Menu />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="linktree-menu">
                  <SheetHeader>
                    <SheetTitle>Menu</SheetTitle>
                    <SheetDescription>
                      Ferramentas da sua conta.
                    </SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Menu principal">
                    <SheetClose asChild>
                      <Link
                        to="/"
                        aria-current={pathname === "/" ? "page" : undefined}
                        onClick={() => {
                          setEditing(false);
                          captureUiInteraction("home_opened");
                        }}
                      >
                        <House />
                        Página inicial
                      </Link>
                    </SheetClose>
                    {managementLinks.length > 0 && (
                      <>
                        <span className="menu-section">
                          {portal ? "Administração" : "Gestão técnica"}
                        </span>
                        {managementLinks.map(({ to, label, icon: Icon }) => (
                          <SheetClose asChild key={to}>
                            <Link
                              to={to}
                              onClick={() =>
                                captureUiInteraction("administration_opened", {
                                  destination: to,
                                })
                              }
                              aria-current={
                                pathname === to ? "page" : undefined
                              }
                            >
                              <Icon />
                              {label}
                            </Link>
                          </SheetClose>
                        ))}
                        <SheetClose asChild>
                          <a
                            href="https://us.posthog.com/project/795309/dashboard/2465399"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              captureUiInteraction("statistics_opened")
                            }
                          >
                            <ChartNoAxesCombined /> Estatísticas
                          </a>
                        </SheetClose>
                      </>
                    )}
                  </nav>
                </SheetContent>
              </Sheet>
            )}
          </div>
          <div className="flex items-center gap-2">
            {portal && (
              <Button
                variant="utility"
                size="icon-touch"
                aria-label={
                  editing && pathname === "/"
                    ? "Concluir edição"
                    : "Editar links"
                }
                aria-pressed={editing && pathname === "/"}
                onClick={requestEdit}
              >
                {editing && pathname === "/" ? <Check /> : <Pencil />}
              </Button>
            )}
            <DropdownMenu
              onOpenChange={(open) => {
                setAnalyticsOverlay("account", open);
                if (open) captureUiInteraction("account_menu_opened");
              }}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  variant="utility"
                  size="icon-touch"
                  aria-label={profile ? "Minha conta" : "Abrir menu da conta"}
                  data-analytics-control="account_menu_opened"
                >
                  {profile ? (
                    <Avatar className="size-7">
                      <AvatarFallback>
                        {profile.displayName.slice(0, 1)}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    <UserRound />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  {profile ? (
                    <>
                      <DropdownMenuLabel>
                        {profile.displayName}
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link to={portal ? "/minha-conta" : "/gestao"}>
                          <UserRound />
                          {portal ? "Minha conta" : "Gestão técnica"}
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem
                      onSelect={() => {
                        setLogin(true);
                        captureUiInteraction("login_opened");
                      }}
                    >
                      <UserRound />
                      Entrar
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Palette />
                      Aparência
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuRadioGroup
                        value={
                          portal ? dashboard.data?.mode || "system" : theme
                        }
                        onValueChange={(next) => void chooseTheme(next)}
                      >
                        <DropdownMenuRadioItem
                          value="light"
                          disabled={themePending}
                        >
                          <Sun />
                          Claro
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem
                          value="dark"
                          disabled={themePending}
                        >
                          <Moon />
                          Escuro
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem
                          value="system"
                          disabled={themePending}
                        >
                          <Monitor />
                          Sistema
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                      {portal && (
                        <DropdownMenuGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link to="/aparencia">
                              <Settings />
                              Personalizar aparência
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      )}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  {profile && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => void logout()}>
                        <LogOut />
                        Sair da conta
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="linktree-main linktree-main-frame"
        >
          <PageTransition
            key={profile?.membershipId || profile?.id || "public"}
          />
        </main>
        <footer className="linktree-footer">
          <Link to="/">Mosaico &amp; Co.</Link>
          <CookiePreferencesButton />
          <CookieNotice compact />
        </footer>
        <Dialog
          open={login}
          onOpenChange={(open) => {
            setLogin(open);
            if (!open) {
              setEditIntent(false);
              setFavoriteIntent(undefined);
            }
          }}
        >
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Entre na sua conta</DialogTitle>
              <DialogDescription>
                Organize e favorite seus links em um só lugar.
              </DialogDescription>
            </DialogHeader>
            <LoginForm
              onSuccess={() => {
                setLogin(false);
                if (editIntent) setEditing(true);
                setEditIntent(false);
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
    </HomeControls>
  );
}

export function LinkRow({
  link,
  publicAsset = false,
  analytics,
}: {
  link: HomeLink;
  publicAsset?: boolean;
  analytics?: PublicLinkAnalytics;
}) {
  return (
    <li className="space-card">
      <div className="space-card-content">
        <LinkTile
          link={link}
          style={link.style}
          publicAsset={publicAsset}
          analytics={analytics}
        />
      </div>
    </li>
  );
}

export function CompanyHome() {
  const query = useQuery({
    queryKey: ["home", "public"],
    queryFn: () => api<Home>("/public/home", "GET", undefined, false),
    refetchInterval: 30000,
  });
  if (query.isPending) return <Loading />;
  if (query.error || !query.data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  const { brand, links, categories } = query.data;
  return (
    <section className="linktree-page">
      <IdentityHeader {...brand} analyticsPublic />
      {categories.map((group) => {
        const selected = links.filter((link) =>
          group.itemIds.includes(link.id),
        );
        return selected.length ? (
          <section className="space-category" key={group.id}>
            <div className="space-category-heading">
              <h2>{group.name}</h2>
            </div>
            <ul
              className="linktree-links"
              aria-label={`Links de ${group.name}`}
            >
              {selected.map((link) => (
                <LinkRow
                  key={link.id}
                  link={link}
                  publicAsset
                  analytics={{
                    name: link.title,
                    category: group.name,
                    position:
                      categories
                        .flatMap((category) => category.itemIds)
                        .indexOf(link.id) + 1,
                    featured: !!link.featured,
                  }}
                />
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!links.length && (
        <Blank
          title="Nossos links chegam em breve"
          description="Os canais da Mosaico serão publicados aqui."
        />
      )}
      {links.some((link) => new URL(link.url).hostname === "example.com") && (
        <p className="demo-caption">
          Links de demonstração · em breve, nossos canais oficiais.
        </p>
      )}
    </section>
  );
}
