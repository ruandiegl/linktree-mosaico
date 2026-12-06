import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Blank, Loading, Failure } from "@/components/common";
import { CookiePolicy } from "@/components/cookies";
import { AnalyticsConsent } from "@/components/analytics-consent";
import { AccessHelp, Invite } from "@/pages/access";
import { LoginPage } from "@/components/login-form";
import { SimpleShell, CompanyHome, useSession } from "@/pages/simple";
import type { Profile } from "@/lib/types";

const PersonalHome = lazy(() =>
  import("@/pages/personal-space").then((module) => ({
    default: module.PersonalHome,
  })),
);
const PublicPageAdmin = lazy(() =>
  import("@/pages/public-page").then((module) => ({
    default: module.PublicPageAdmin,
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
  const profile = useSession();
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
      <AnalyticsConsent
        userId={logged?.id}
        sessionResolved={!profile.isPending && !profile.isError}
      />
      <Suspense
        fallback={
          <main className="public-page">
            <Loading />
          </main>
        }
      >
        <Routes>
          <Route element={<SimpleShell profile={logged} />}>
            <Route
              path="/"
              element={
                profile.isPending ? (
                  <Loading />
                ) : profile.error ? (
                  <Failure
                    error={profile.error}
                    retry={() => void profile.refetch()}
                  />
                ) : logged?.context === "PORTAL" ? (
                  <PersonalHome profile={logged} />
                ) : (
                  <CompanyHome />
                )
              }
            />
            {Object.entries({
              "/meu-espaco": "/",
              "/meus-links": "/",
              "/empresa": "/",
              "/app": "/",
              "/app/empresa": "/",
              "/app/meus-links": "/",
              "/favoritos": "/?favoritos=1",
              "/app/favoritos": "/?favoritos=1",
            }).map(([from, to]) => (
              <Route
                key={from}
                path={from}
                element={<Navigate to={to} replace />}
              />
            ))}
            <Route
              path="/meu-espaco/editar"
              element={<Navigate to="/" state={{ edit: true }} replace />}
            />
            <Route
              path="/aparencia"
              element={
                profile.isPending ? (
                  <Loading />
                ) : logged ? (
                  portal(<AppearancePage />)
                ) : (
                  <Navigate to="/entrar?next=/aparencia" replace />
                )
              }
            />
            <Route
              path="/minha-conta"
              element={
                profile.isPending ? (
                  <Loading />
                ) : logged ? (
                  portal(<AccountPage profile={logged} />)
                ) : (
                  <Navigate to="/entrar?next=/minha-conta" replace />
                )
              }
            />
            <Route
              path="/admin/pagina-publica"
              element={
                profile.isPending ? (
                  <Loading />
                ) : logged ? (
                  portal(<PublicPageAdmin />, ["OWNER", "ADMIN", "EDITOR"])
                ) : (
                  <Navigate to="/entrar?next=/admin/pagina-publica" replace />
                )
              }
            />
            <Route
              element={
                profile.isPending ? (
                  <Loading />
                ) : logged ? (
                  <Outlet />
                ) : (
                  <Navigate
                    to={`${location.pathname.startsWith("/gestao") ? "/gestao/entrar" : "/entrar"}?next=${encodeURIComponent(location.pathname)}`}
                    replace
                  />
                )
              }
            >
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
                element={portal(
                  logged && <OrganizationPage profile={logged} />,
                  ["OWNER", "ADMIN"],
                )}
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
          </Route>
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/gestao/entrar" element={<LoginPage technical />} />
          <Route path="/ajuda-acesso" element={<AccessHelp />} />
          <Route path="/convite" element={<Invite />} />
          <Route path="/privacidade/cookies" element={<CookiePolicy />} />
          {Object.entries({
            "/app/aparencia": "/aparencia",
            "/app/conta": "/minha-conta",
          }).map(([from, to]) => (
            <Route
              key={from}
              path={from}
              element={<Navigate to={to} replace />}
            />
          ))}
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
    </>
  );
}
