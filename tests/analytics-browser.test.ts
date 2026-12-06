import { afterEach, beforeEach, expect, test, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  granted: false,
  init: vi.fn(),
  set_config: vi.fn(),
  capture: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(() => {
    sdk.granted = false;
  }),
  opt_in_capturing: vi.fn(() => {
    sdk.granted = true;
  }),
  opt_out_capturing: vi.fn(() => {
    sdk.granted = false;
  }),
  has_opted_in_capturing: vi.fn(() => sdk.granted),
}));
vi.mock("posthog-js", () => ({ default: sdk }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  sdk.granted = false;
  vi.stubGlobal("window", {
    location: { origin: "https://links.example.com" },
  });
  vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_test_only");
  vi.stubEnv("VITE_POSTHOG_HOST", "https://us.i.posthog.com");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("não inicia antes da escolha e não duplica visitas; logout e retirada interrompem a identidade", async () => {
  const { syncAnalytics, captureLinkClick } =
    await import("../src/lib/analytics.js");
  syncAnalytics(false, undefined, "/");
  captureLinkClick("link-test", "public");
  expect(sdk.init).not.toHaveBeenCalled();
  expect(sdk.capture).not.toHaveBeenCalled();
  syncAnalytics(true, undefined, "/");
  syncAnalytics(true, undefined, "/");
  expect(sdk.init).toHaveBeenCalledTimes(1);
  expect(
    sdk.capture.mock.calls.filter(([event]) => event === "$pageview"),
  ).toHaveLength(1);
  syncAnalytics(true, "user-uuid", "/minha-conta");
  expect(sdk.identify).toHaveBeenCalledWith("user-uuid");
  expect(sdk.reset).not.toHaveBeenCalled();
  syncAnalytics(true, undefined, "/");
  expect(sdk.reset).toHaveBeenCalledTimes(1);
  captureLinkClick("link-test", "public");
  expect(sdk.capture).toHaveBeenLastCalledWith("link_clicked", {
    link_id: "link-test",
    link_scope: "public",
  });
  syncAnalytics(false, undefined, "/");
  const count = sdk.capture.mock.calls.length;
  captureLinkClick("link-test", "public");
  expect(sdk.capture).toHaveBeenCalledTimes(count);
  expect(sdk.opt_out_capturing).toHaveBeenCalledOnce();
  expect(sdk.opt_in_capturing).toHaveBeenCalledTimes(2);
  syncAnalytics(true, undefined, "/");
  expect(sdk.opt_in_capturing).toHaveBeenCalledTimes(3);
  captureLinkClick("private-link", "personal");
  expect(sdk.capture.mock.calls.flat()).not.toContain("private-link");
});

test("não inicia na tela de convite e preserva o site sem configuração", async () => {
  const { syncAnalytics } = await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/convite");
  syncAnalytics(true, undefined, "/Convite/");
  syncAnalytics(true, undefined, "/conv%69te");
  expect(sdk.init).not.toHaveBeenCalled();
  vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "");
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() => syncAnalytics(true, undefined, "/")).not.toThrow();
  expect(sdk.init).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledWith(expect.any(Error));
  error.mockRestore();
});

test("retirada local não é desfeita por um recibo antigo quando a API falha", async () => {
  const { syncAnalytics, withdrawAnalytics, permitAnalytics } =
    await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/");
  withdrawAnalytics();
  const count = sdk.capture.mock.calls.length;
  syncAnalytics(true, undefined, "/minha-conta");
  expect(sdk.capture).toHaveBeenCalledTimes(count);
  permitAnalytics();
  syncAnalytics(true, undefined, "/minha-conta");
  expect(sdk.capture).toHaveBeenCalledTimes(count + 1);
});

test("retirada ou limpeza da sessão não reutiliza a identidade anterior ao permitir novamente", async () => {
  const { syncAnalytics } = await import("../src/lib/analytics.js");
  syncAnalytics(true, "account-a", "/");
  syncAnalytics(false, undefined, "/");
  syncAnalytics(true, undefined, "/");
  expect(sdk.reset).toHaveBeenCalledOnce();
  syncAnalytics(true, "account-b", "/");
  expect(sdk.identify).toHaveBeenLastCalledWith("account-b");
  sdk.opt_out_capturing.mockImplementationOnce(() => {
    throw new Error("Blocked storage");
  });
  expect(() => syncAnalytics(false, undefined, "/")).not.toThrow();
});

test("retirada em outra aba bloqueia eventos e reativação com consentimento antigo em cache", async () => {
  const { syncAnalytics, captureLinkClick, refreshAnalyticsWithdrawal } =
    await import("../src/lib/analytics.js");
  const getItem = vi.fn<() => string | null>(() => null);
  vi.stubGlobal("localStorage", { getItem });
  syncAnalytics(true, undefined, "/");
  const count = sdk.capture.mock.calls.length;
  getItem.mockReturnValue("true");
  captureLinkClick("public-link", "public");
  syncAnalytics(true, undefined, "/minha-conta");
  refreshAnalyticsWithdrawal();
  expect(sdk.capture).toHaveBeenCalledTimes(count);
  expect(sdk.opt_out_capturing).toHaveBeenCalledOnce();
});

test("retirada permanece em memória se a gravação local falhar mas a leitura funcionar", async () => {
  const { syncAnalytics, withdrawAnalytics } =
    await import("../src/lib/analytics.js");
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new Error("Quota exceeded");
    },
  });
  syncAnalytics(true, undefined, "/");
  withdrawAnalytics();
  const count = sdk.capture.mock.calls.length;
  syncAnalytics(true, undefined, "/minha-conta");
  expect(sdk.capture).toHaveBeenCalledTimes(count);
});

test("URLs sensíveis e títulos são removidos antes de enviar, inclusive nas métricas", async () => {
  const { syncAnalytics } = await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/");
  const config = sdk.init.mock.calls[0][1];
  const event = config.before_send({
    uuid: "test",
    event: "$pageview",
    properties: {
      distinct_id: "anonymous",
      $current_url: "https://links.example.com/convite?token=secret#private",
      $initial_current_url:
        "https://links.example.com/gestao/usuarios/secret/credenciais?email=test@example.com",
      $pathname: "/unknown/person@example.com",
      $title: "Private page",
      $elements: [{ attr__href: "https://private.example.com" }],
      $web_vitals_INP_event: { url: "https://links.example.com/?token=secret" },
    },
    $set_once: {
      $initial_current_url: "https://links.example.com/?token=secret",
    },
  });
  const serialized = JSON.stringify(event);
  expect(serialized).not.toMatch(
    /secret|private|example.com\/\?|test@example|person@example|Private page/,
  );
  expect(serialized).toContain("https://links.example.com/convite");
  expect(config.disable_session_recording).toBe(true);
  expect(config.autocapture.css_selector_allowlist).toEqual([
    "[data-analytics-link]",
    "[data-analytics-control]",
  ]);
});

test("cliques públicos identificam o nome, categoria e posição sem coletar o destino", async () => {
  const { syncAnalytics, captureLinkClick } =
    await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/");
  captureLinkClick("public-link", "public", {
    name: "Conheça a Mosaico",
    category: "Sobre a empresa",
    position: 3,
    featured: false,
  });
  expect(sdk.capture).toHaveBeenLastCalledWith("link_clicked", {
    link_id: "public-link",
    link_scope: "public",
    link_name: "Conheça a Mosaico",
    link_category: "Sobre a empresa",
    link_position: 3,
    link_featured: false,
  });
  const count = sdk.capture.mock.calls.length;
  captureLinkClick("private-link", "personal", { name: "Nome privado" });
  expect(sdk.capture).toHaveBeenCalledTimes(count);
});

test("redes sociais e controles têm nomes legíveis, preservam dados de formulário e respeitam retirada", async () => {
  const {
    syncAnalytics,
    captureSocialClick,
    captureUiInteraction,
    withdrawAnalytics,
  } = await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/");
  captureSocialClick("Instagram", 1);
  expect(sdk.capture).toHaveBeenLastCalledWith("social_link_clicked", {
    social_network: "Instagram",
    link_position: 1,
  });
  captureUiInteraction("theme_changed", { value: "dark" });
  expect(sdk.capture).toHaveBeenLastCalledWith("ui_interaction", {
    control_id: "theme_changed",
    control_name: "Mudar aparência",
    control_value: "dark",
  });
  captureUiInteraction("login_opened", { value: "secret-password" });
  expect(sdk.capture).toHaveBeenLastCalledWith("ui_interaction", {
    control_id: "login_opened",
    control_name: "Entrar na conta",
  });
  withdrawAnalytics();
  const count = sdk.capture.mock.calls.length;
  captureSocialClick("Instagram", 1);
  captureUiInteraction("account_menu_opened");
  expect(sdk.capture).toHaveBeenCalledTimes(count);
});

test("mapa visual só contém coordenadas de cliques da página pública, sem parâmetros nem conteúdo", async () => {
  const { syncAnalytics, withdrawAnalytics } =
    await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/");
  expect(sdk.set_config).not.toHaveBeenCalled();
  syncAnalytics(true, undefined, "/", true);
  expect(sdk.set_config).toHaveBeenLastCalledWith({ capture_heatmaps: true });
  const sanitize = sdk.init.mock.calls[0][1].before_send;
  const batch = {
    uuid: "heatmap",
    event: "$$heatmap",
    properties: {
      $heatmap_data: {
        "https://links.example.com/?token=secret#private": [
          { x: 30, y: 60, type: "click", target_fixed: false, text: "private" },
          { x: 99, y: 99, type: "mousemove" },
        ],
        "https://links.example.com/minha-conta": [
          { x: 20, y: 40, type: "click" },
        ],
      },
    },
  };
  expect(sanitize(batch).properties.$heatmap_data).toEqual({
    "https://links.example.com/": [
      { x: 30, y: 60, type: "click", target_fixed: false },
    ],
  });
  syncAnalytics(true, "account", "/");
  expect(sdk.set_config).toHaveBeenLastCalledWith({ capture_heatmaps: false });
  expect(sanitize(batch)).toBeNull();
  syncAnalytics(true, undefined, "/minha-conta");
  expect(sanitize(batch)).toBeNull();
  withdrawAnalytics();
  expect(sanitize(batch)).toBeNull();
});

test("mapa é suspenso em modais e menus, sem misturar cliques em formulários com a página pública", async () => {
  const { syncAnalytics, setAnalyticsOverlay } =
    await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/", true);
  setAnalyticsOverlay("login", true);
  expect(sdk.set_config).toHaveBeenLastCalledWith({ capture_heatmaps: false });
  setAnalyticsOverlay("cookies", true);
  setAnalyticsOverlay("login", false);
  expect(sdk.set_config).toHaveBeenLastCalledWith({ capture_heatmaps: false });
  setAnalyticsOverlay("cookies", false);
  expect(sdk.set_config).toHaveBeenLastCalledWith({ capture_heatmaps: true });
});

test("falha do SDK ao suspender o mapa mantém coordenadas bloqueadas após fechar o modal", async () => {
  const { syncAnalytics, setAnalyticsOverlay } =
    await import("../src/lib/analytics.js");
  syncAnalytics(true, undefined, "/", true);
  const sanitize = sdk.init.mock.calls[0][1].before_send;
  const event = {
    uuid: "pending",
    event: "$$heatmap",
    properties: {
      $heatmap_data: {
        "https://links.example.com/": [{ x: 10, y: 20, type: "click" }],
      },
    },
  };
  sdk.set_config.mockImplementationOnce(() => {
    throw new Error("SDK unavailable");
  });
  expect(() => setAnalyticsOverlay("login", true)).not.toThrow();
  setAnalyticsOverlay("login", false);
  syncAnalytics(true, undefined, "/", true);
  expect(sanitize(event)).toBeNull();
});

test("checagem de sessão anônima preserva consentimento público e remove dados privados", async () => {
  const { api, queryClient } = await import("../src/lib/api.js");
  const consent = { recorded: true, analytics: true, policyVersion: 2 };
  queryClient.setQueryData(["cookies"], consent);
  queryClient.setQueryData(["policy"], { version: 2 });
  queryClient.setQueryData(["dashboard"], { private: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        { error: { code: "UNAUTHENTICATED", message: "Sem sessão" } },
        { status: 401 },
      ),
    ),
  );
  await expect(api("/me", "GET", undefined, false)).rejects.toThrow(
    "Sem sessão",
  );
  expect(queryClient.getQueryData(["cookies"])).toEqual(consent);
  expect(queryClient.getQueryData(["policy"])).toEqual({ version: 2 });
  expect(queryClient.getQueryData(["dashboard"])).toBeUndefined();
  expect(queryClient.getQueryData(["profile"])).toBeNull();
  queryClient.clear();
});
