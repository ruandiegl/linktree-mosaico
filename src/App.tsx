import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Blank, Loading } from "@/components/common";
import { CookieNotice, CookiePolicy } from "@/components/cookies";
import { Login, AccessHelp, Invite } from "@/pages/access";
import { useApi } from "@/lib/api";
import type { Profile } from "@/lib/types";

const Shell = lazy(() =>
  import("@/components/layout").then((module) => ({ default: module.Shell })),
);
const DashboardPage = lazy(() =>
  import("@/pages/dashboard").then((module) => ({
    default: module.DashboardPage,
  })),
);
const CatalogPage = lazy(() =>
  import("@/pages/catalog").then((module) => ({ default: module.CatalogPage })),
);
const AppearancePage = lazy(() =>
  import("@/pages/settings").then((module) => ({
    default: module.AppearancePage,
  })),
);
const AccountPage = lazy(() =>
  import("@/pages/settings").then((module) => ({
    default: module.AccountPage,
  })),
);
const MembersPage = lazy(() =>
  import("@/pages/administration").then((module) => ({
    default: module.MembersPage,
  })),
);
const TechnicalPage = lazy(() =>
  import("@/pages/administration").then((module) => ({
    default: module.TechnicalPage,
  })),
);
const AuditPage = lazy(() =>
  import("@/pages/administration").then((module) => ({
    default: module.AuditPage,
  })),
);
const OrganizationPage = lazy(() =>
  import("@/pages/administration").then((module) => ({
    default: module.OrganizationPage,
  })),
);
const SecurityPage = lazy(() =>
  import("@/pages/administration").then((module) => ({
    default: module.SecurityPage,
  })),
);

function Permission({
  profile,
  allowed,
  technical = false,
  children,
}: {
  profile: Profile;
  allowed?: string[];
  technical?: boolean;
  children: ReactNode;
}) {
  if (
    technical
      ? profile.context !== "PLATFORM"
      : profile.context !== "PORTAL" ||
        (allowed && !allowed.includes(profile.role || ""))
  )
    return (
      <Blank
        title="Este espaço não está disponível para sua conta"
        description="Entre com o contexto e o papel apropriados ou volte ao seu painel."
        action={
          <Button asChild variant="outline">
            <Link to={profile.context === "PLATFORM" ? "/gestao" : "/app"}>
              Voltar ao meu espaço
            </Link>
          </Button>
        }
      />
    );
  return children;
}
export default function App() {
  const profile = useApi<Profile>(["profile"], "/auth/me");
  const location = useLocation();
  const logged = profile.data;
  const portal = (children: ReactNode, allowed?: string[]) =>
    logged ? (
      <Permission profile={logged} allowed={allowed}>
        {children}
      </Permission>
    ) : null;
  const technical = (children: ReactNode) =>
    logged ? (
      <Permission profile={logged} technical>
        {children}
      </Permission>
    ) : null;
  return (
    <>
      <Suspense
        fallback={
          <main className="public-page">
            <Loading />
          </main>
        }
      >
        <Routes>
          <Route path="/" element={<Navigate to="/app" replace />} />
          <Route path="/entrar" element={<Login />} />
          <Route path="/ajuda-acesso" element={<AccessHelp />} />
          <Route path="/convite" element={<Invite />} />
          <Route path="/privacidade/cookies" element={<CookiePolicy />} />
          <Route
            element={
              profile.isPending ? (
                <div className="public-page">
                  <Loading />
                </div>
              ) : logged ? (
                <Shell profile={logged} />
              ) : (
                <Navigate
                  to={`/entrar?next=${encodeURIComponent(location.pathname)}`}
                  replace
                />
              )
            }
          >
            <Route
              path="/app"
              element={portal(logged && <DashboardPage profile={logged} />)}
            />
            <Route
              path="/app/favoritos"
              element={portal(logged && <DashboardPage profile={logged} />)}
            />
            <Route path="/app/empresa" element={portal(<CatalogPage />)} />
            <Route
              path="/app/meus-links"
              element={portal(<CatalogPage personal />)}
            />
            <Route path="/app/aparencia" element={portal(<AppearancePage />)} />
            <Route
              path="/app/conta"
              element={portal(logged && <AccountPage profile={logged} />)}
            />
            <Route
              path="/admin/catalogo"
              element={portal(<CatalogPage administrative />, [
                "OWNER",
                "ADMIN",
                "EDITOR",
              ])}
            />
            <Route
              path="/admin/membros"
              element={portal(logged && <MembersPage profile={logged} />, [
                "OWNER",
                "ADMIN",
              ])}
            />
            <Route
              path="/admin/organizacao"
              element={portal(logged && <OrganizationPage profile={logged} />, [
                "OWNER",
                "ADMIN",
              ])}
            />
            <Route
              path="/admin/auditoria"
              element={portal(<AuditPage />, ["OWNER", "ADMIN"])}
            />
            <Route path="/gestao" element={technical(<TechnicalPage />)} />
            <Route
              path="/gestao/seguranca"
              element={technical(<SecurityPage />)}
            />
            <Route
              path="/gestao/usuarios/:id/credenciais"
              element={technical(<TechnicalPage />)}
            />
          </Route>
          <Route
            path="*"
            element={
              <main className="public-page">
                <Blank
                  title="Este caminho não existe"
                  description="Volte ao portal para encontrar os recursos da sua empresa."
                  action={
                    <Button asChild>
                      <Link to="/app">Ir para o portal</Link>
                    </Button>
                  }
                />
              </main>
            }
          />
        </Routes>
      </Suspense>
      <CookieNotice />
    </>
  );
}
