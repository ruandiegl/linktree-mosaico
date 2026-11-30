import { useEffect } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutGrid,
  Star,
  Building2,
  Link2,
  Palette,
  Users,
  Settings,
  ClipboardList,
  ShieldCheck,
  LogOut,
  LifeBuoy,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import { toast } from "sonner";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Brand, roleName } from "@/components/common";
import { CookiePreferencesButton } from "@/components/cookies";
import { api, queryClient, useApi } from "@/lib/api";
import type { Dashboard, Profile } from "@/lib/types";

function CloseMobileNavigationOnRoute() {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);
  return null;
}

export function Shell({ profile }: { profile: Profile }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setTheme, resolvedTheme } = useTheme();
  const panel = useApi<Dashboard>(
    ["dashboard"],
    "/me/dashboard",
    profile.context === "PORTAL",
  );
  const personal = pathname.startsWith("/app") && pathname !== "/app/empresa";
  useEffect(() => {
    setTheme(personal ? panel.data?.mode || "system" : "system");
  }, [personal, panel.data?.mode, setTheme]);
  useEffect(() => {
    const global = profile.organization?.theme;
    const overrides = personal ? panel.data?.themeOverrides : undefined;
    const theme = {
      ...global,
      ...overrides,
      dark: { ...global?.dark, ...overrides?.dark },
    };
    const palette = resolvedTheme === "dark" ? theme.dark : theme;
    const root = document.documentElement;
    const mapping = {
      accent: "--primary",
      background: "--background",
      surface: "--card",
      text: "--foreground",
      border: "--border",
      focus: "--ring",
    } as const;
    const properties = [
      ...Object.values(mapping),
      "--primary-foreground",
      "--font-sans",
      "--radius",
      "--workspace-background",
      "font-size",
    ];
    for (const [key, variable] of Object.entries(mapping)) {
      const value = palette[key as keyof typeof mapping];
      if (value) root.style.setProperty(variable, value);
      else root.style.removeProperty(variable);
    }
    if (palette.accent)
      root.style.setProperty("--primary-foreground", "#ffffff");
    else root.style.removeProperty("--primary-foreground");
    if (theme.font)
      root.style.setProperty(
        "--font-sans",
        {
          humanist: '"Manrope Variable", sans-serif',
          system: "system-ui, sans-serif",
          serif: "Georgia, serif",
        }[theme.font],
      );
    if (theme.radius)
      root.style.setProperty(
        "--radius",
        { soft: ".85rem", square: ".3rem", round: "1.4rem" }[theme.radius],
      );
    if (theme.baseSize)
      root.style.fontSize = { small: "14px", medium: "16px", large: "18px" }[
        theme.baseSize
      ];
    const gradients = {
      forest: "linear-gradient(135deg,#e7f0e8,#d2e2cf)",
      ocean: "linear-gradient(135deg,#e3f0f8,#c9dfe9)",
      iris: "linear-gradient(135deg,#f0e9f5,#dcd1e9)",
    };
    const background =
      theme.backgroundKind === "image" && theme.backgroundAssetId
        ? `linear-gradient(color-mix(in srgb,var(--background),transparent 8%),color-mix(in srgb,var(--background),transparent 8%)),url(/api/v1/assets/${theme.backgroundAssetId})`
        : theme.backgroundKind === "gradient"
          ? `linear-gradient(color-mix(in srgb,var(--background),transparent 15%),color-mix(in srgb,var(--background),transparent 15%)),${gradients[theme.gradient || "forest"]}`
          : "none";
    root.style.setProperty("--workspace-background", background);
    return () => {
      for (const property of properties) root.style.removeProperty(property);
    };
  }, [
    personal,
    profile.organization?.theme,
    panel.data?.themeOverrides,
    resolvedTheme,
  ]);
  const basic = [
    { path: "/app", label: "Meu painel", icon: LayoutGrid },
    { path: "/app/favoritos", label: "Favoritos", icon: Star },
    { path: "/app/empresa", label: "Empresa", icon: Building2 },
    { path: "/app/meus-links", label: "Meus links", icon: Link2 },
    { path: "/app/aparencia", label: "Aparência", icon: Palette },
  ];
  const admin = [
    { path: "/admin/catalogo", label: "Catálogo", icon: ClipboardList },
    ...(["ADMIN", "OWNER"].includes(profile.role || "")
      ? [
          { path: "/admin/membros", label: "Pessoas e convites", icon: Users },
          { path: "/admin/organizacao", label: "Organização", icon: Settings },
          { path: "/admin/auditoria", label: "Auditoria", icon: ShieldCheck },
        ]
      : []),
  ];
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      queryClient.clear();
      navigate("/entrar");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  function menu(items: typeof basic) {
    return (
      <SidebarMenu>
        {items.map(({ path, label, icon: Icon }) => (
          <SidebarMenuItem key={path}>
            <SidebarMenuButton
              asChild
              isActive={pathname === path}
              tooltip={label}
            >
              <NavLink to={path} end>
                <Icon />
                <span>{label}</span>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    );
  }
  return (
    <SidebarProvider
      style={{ "--sidebar-width": "15.5rem" } as React.CSSProperties}
    >
      <CloseMobileNavigationOnRoute />
      <a href="#main" className="skip-link">
        Ir para o conteúdo
      </a>
      <Sidebar>
        <SidebarHeader className="p-6">
          <Link to="/app" aria-label="Mosaico Links, meu painel">
            <Brand
              name={profile.organization?.name}
              logo={profile.organization?.theme.logoAssetId}
            />
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Seu espaço</SidebarGroupLabel>
            <SidebarGroupContent>
              {menu(
                profile.context === "PLATFORM"
                  ? [
                      {
                        path: "/gestao",
                        label: "Contas e credenciais",
                        icon: ShieldCheck,
                      },
                      {
                        path: "/gestao/seguranca",
                        label: "Segurança e política",
                        icon: ClipboardList,
                      },
                    ]
                  : basic,
              )}
            </SidebarGroupContent>
          </SidebarGroup>
          {profile.context === "PORTAL" &&
            ["OWNER", "ADMIN", "EDITOR"].includes(profile.role || "") && (
              <SidebarGroup>
                <SidebarGroupLabel>Administração</SidebarGroupLabel>
                <SidebarGroupContent>{menu(admin)}</SidebarGroupContent>
              </SidebarGroup>
            )}
        </SidebarContent>
        <SidebarFooter className="p-4">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link to="/ajuda-acesso">
                  <LifeBuoy />
                  <span>Precisa de uma mão?</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link
                  to={profile.context === "PLATFORM" ? "/entrar" : "/app/conta"}
                >
                  <Avatar className="size-8">
                    <AvatarFallback>
                      {profile.displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{profile.displayName}</span>
                    <span className="text-xs text-muted-foreground">
                      {profile.context === "PLATFORM"
                        ? "Programador"
                        : roleName[profile.role || "MEMBER"]}
                    </span>
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <Button variant="ghost" className="justify-start" onClick={logout}>
            <LogOut data-icon="inline-start" />
            Sair da conta
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="app-header">
          <div className="flex items-center gap-3">
            <SidebarTrigger aria-label="Abrir ou fechar navegação" />
            <Separator orientation="vertical" className="h-5" />
            <span>
              {profile.context === "PLATFORM"
                ? "Gestão técnica"
                : profile.organization?.name}
            </span>
          </div>
          <span className="header-date">
            {new Intl.DateTimeFormat("pt-BR", {
              day: "numeric",
              month: "long",
            }).format(new Date())}
          </span>
        </header>
        <main id="main" tabIndex={-1} className="workspace">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>Mosaico Links. Seu trabalho conectado.</span>
          <CookiePreferencesButton />
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}
