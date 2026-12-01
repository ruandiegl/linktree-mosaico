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
  Star,
  Palette,
  Settings,
  LogOut,
  LifeBuoy,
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
import { HomeControls, useHomeControls } from "@/lib/home-controls";
import { WorkspaceTheme } from "@/components/workspace-theme";
import { PageTransition } from "@/components/page-transition";
import { LinkTile } from "@/components/link-tile";
import { IdentityHeader } from "@/components/identity-header";
import { SpaceFilterBar } from "@/components/space-filters";
import { emptyFilters, filterSpace } from "@/lib/space";
import type { Dashboard, Item, Profile, Section } from "@/lib/types";

type HomeLink = {
  id: string;
  createdAt?: string;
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
  const [menu, setMenu] = useState(false);
  const [login, setLogin] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editIntent, setEditIntent] = useState(false);
  const [favoriteIntent, setFavoriteIntent] = useState<string>();
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const portal = profile?.context === "PORTAL";
  const dashboard = useApi<Dashboard>(["dashboard"], "/me/dashboard", portal);
  const [themePending, setThemePending] = useState(false);
  useEffect(() => {
    setMenu(false);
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
                    <SheetTitle>Menu</SheetTitle>
                    <SheetDescription>
                      Ajuda e ferramentas da sua conta.
                    </SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Menu principal">
                    <SheetClose asChild>
                      <Link to="/ajuda-acesso">
                        <LifeBuoy />
                        Ajuda de acesso
                      </Link>
                    </SheetClose>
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
              aria-label={
                editing && pathname === "/" ? "Concluir edição" : "Editar links"
              }
              aria-pressed={!!portal && editing && pathname === "/"}
              onClick={requestEdit}
            >
              {portal && editing && pathname === "/" ? <Check /> : <Pencil />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="utility"
                  size="icon-touch"
                  aria-label={profile ? "Minha conta" : "Abrir menu da conta"}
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
                    <DropdownMenuItem onSelect={() => setLogin(true)}>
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
}: {
  link: HomeLink;
  publicAsset?: boolean;
}) {
  const controls = useHomeControls();
  return (
    <li className="space-card">
      <div className="space-card-content">
        <LinkTile link={link} publicAsset={publicAsset} favoriteSpace />
        <Button
          variant="ghost"
          size="icon-touch"
          className="space-star"
          aria-label={`Favoritar ${link.title}`}
          aria-pressed={false}
          onClick={() => controls.requestFavorite(link.id)}
        >
          <Star />
        </Button>
      </div>
    </li>
  );
}

export function CompanyHome() {
  const [filters, setFilters] = useState({ ...emptyFilters });
  const query = useQuery({
    queryKey: ["home", "public"],
    queryFn: () => api<Home>("/public/home", "GET", undefined, false),
    refetchInterval: 30000,
  });
  if (query.isPending) return <Loading />;
  if (query.error || !query.data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  const { brand, links, categories } = query.data;
  const items: Item[] = links.map((link, position) => ({
    id: link.id,
    createdAt: link.createdAt || new Date(0).toISOString(),
    dashboardSectionId:
      categories.find((c) => c.itemIds.includes(link.id))?.id || "",
    favorite: false,
    styleOverrides: {},
    personal: false,
    position,
    link: { ...link, style: {}, version: 0 },
  }));
  const visible = filterSpace(items, filters);
  const groups =
    filters.sort === "manual"
      ? categories
      : [
          {
            id: "results",
            name: "Resultados",
            itemIds: visible.map((i) => i.id),
          },
        ];
  return (
    <section className="linktree-page">
      <IdentityHeader {...brand} />
      <SpaceFilterBar
        filters={filters}
        onChange={setFilters}
        sections={categories}
      />
      <div className="space-feedback">
        <span role="status">{visible.length} links</span>
      </div>
      {groups.map((group) => {
        const selected = visible.filter((i) => group.itemIds.includes(i.id));
        return selected.length ? (
          <section className="space-category" key={group.id}>
            <div className="space-category-heading">
              <h2>{group.name}</h2>
            </div>
            <ul
              className="linktree-links"
              aria-label={`Links de ${group.name}`}
            >
              {selected.map((item) => (
                <LinkRow key={item.id} link={item.link} publicAsset />
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!visible.length && (
        <Blank
          title={
            links.length
              ? "Nenhum link encontrado"
              : "Nossos links chegam em breve"
          }
          description="Tente outro termo ou ajuste os filtros."
          action={
            links.length ? (
              <Button
                variant="outline"
                onClick={() => setFilters({ ...emptyFilters })}
              >
                Limpar busca e filtros
              </Button>
            ) : undefined
          }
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
