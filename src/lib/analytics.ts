import posthog, { type CaptureResult } from "posthog-js";

export { posthog };
let initialized = false;
let allowed = false;
let identity: string | undefined;
let page: string | undefined;
export const analyticsWithdrawalKey = "mosaico-analytics-denied";
let locallyDenied = false;
function isLocallyDenied() {
  if (locallyDenied) return true;
  try {
    return localStorage.getItem(analyticsWithdrawalKey) === "true";
  } catch {
    /* Preserve the in-memory choice if storage is unavailable. */
  }
  return false;
}

function normalizedPath(path: string) {
  try {
    path = decodeURIComponent(path);
  } catch {
    /* Keep malformed paths anonymous. */
  }
  return path.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, "") || "/";
}

// Routes may contain invitation tokens. Never send query strings, hashes or IDs.
export function analyticsPath(path: string) {
  const pathname = normalizedPath(path);
  if (/^\/gestao\/usuarios\/[^/]+\/credenciais$/.test(pathname))
    return "/gestao/usuarios/:id/credenciais";
  return /^\/$|^\/(entrar|convite|ajuda-acesso|aparencia|minha-conta|gestao|gestao\/entrar|gestao\/seguranca|privacidade\/cookies|admin\/(pagina-publica|catalogo|membros|organizacao|auditoria))$/.test(
    pathname,
  )
    ? pathname
    : "/:other";
}

function safeUrl(value: unknown) {
  if (typeof value !== "string") return value;
  try {
    const url = new URL(value);
    return `${url.origin}${analyticsPath(url.pathname)}`;
  } catch {
    return "";
  }
}

function sanitize(event: CaptureResult) {
  if (
    !allowed ||
    isLocallyDenied() ||
    normalizedPath(window.location.pathname || "/") === "/convite"
  )
    return null;
  const properties = event.properties;
  function scrub(values: Record<string, unknown>) {
    for (const key of Object.keys(values)) {
      const value = values[key];
      if (
        /title|search|utm_|gclid|fbclid|\$elements|\$element_text|\$input_value/.test(
          key,
        )
      ) {
        delete values[key];
      } else if (/url|referrer/i.test(key)) values[key] = safeUrl(value);
      else if (/pathname/i.test(key) && typeof value === "string")
        values[key] = analyticsPath(value);
      else if (value && typeof value === "object" && !Array.isArray(value))
        scrub(value as Record<string, unknown>);
    }
  }
  scrub(properties);
  // Automatic person properties can include the original landing URL.
  delete event.$set;
  delete event.$set_once;
  delete properties.$set;
  delete properties.$set_once;
  properties.environment = import.meta.env.PROD ? "production" : "development";
  return event;
}

export function stopAnalytics() {
  const wasAllowed = allowed;
  allowed = false;
  page = undefined;
  identity = undefined;
  if (initialized && wasAllowed) {
    try {
      posthog.reset();
    } catch {
      /* Keep the portal usable if storage is blocked. */
    }
    try {
      posthog.opt_out_capturing();
    } catch {
      /* before_send still blocks events. */
    }
  }
}

export function withdrawAnalytics() {
  locallyDenied = true;
  try {
    localStorage.setItem(analyticsWithdrawalKey, "true");
  } catch {
    /* The in-memory guard still applies. */
  }
  stopAnalytics();
}

export function permitAnalytics() {
  locallyDenied = false;
  try {
    localStorage.removeItem(analyticsWithdrawalKey);
  } catch {
    /* The current confirmed choice still applies. */
  }
}

export function refreshAnalyticsWithdrawal() {
  if (isLocallyDenied()) stopAnalytics();
}

export function syncAnalytics(
  consent: boolean,
  userId: string | undefined,
  pathname: string,
) {
  if (!consent || isLocallyDenied() || normalizedPath(pathname) === "/convite")
    return stopAnalytics();
  const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  const host = import.meta.env.VITE_POSTHOG_HOST;
  if (!token || !host) {
    if (import.meta.env.DEV && !initialized) {
      const variable = !token
        ? "VITE_POSTHOG_PROJECT_TOKEN"
        : "VITE_POSTHOG_HOST";
      console.error(
        new Error(
          `${variable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variable} is configured`,
        ),
      );
    }
    return;
  }
  try {
    if (!initialized) {
      posthog.init(token, {
        api_host: host,
        ui_host: "https://us.posthog.com",
        defaults: "2026-08-30",
        capture_pageview: false,
        capture_pageleave: true,
        capture_performance: { web_vitals: true },
        autocapture: {
          dom_event_allowlist: ["click"],
          css_selector_allowlist: ["[data-analytics-link]"],
          capture_copied_text: false,
          capture_value_css_selector_allowlist: [],
        },
        mask_all_text: true,
        mask_all_element_attributes: true,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_feature_flags: true,
        capture_exceptions: false,
        rageclick: false,
        capture_dead_clicks: false,
        save_campaign_params: false,
        save_referrer: false,
        opt_out_capturing_by_default: true,
        opt_out_persistence_by_default: true,
        cookie_expiration: 180,
        person_profiles: "identified_only",
        before_send: sanitize,
      });
      initialized = true;
    }
    if (identity && identity !== userId) {
      posthog.reset();
      page = undefined;
    }
    allowed = true;
    if (!posthog.has_opted_in_capturing())
      posthog.opt_in_capturing({ captureEventName: false });
    if (userId && userId !== identity) posthog.identify(userId);
    identity = userId;
    if (page !== pathname) {
      posthog.capture("$pageview", {
        $current_url: `${window.location.origin}${analyticsPath(pathname)}`,
      });
      page = pathname;
    }
  } catch {
    // Analytics is optional: a blocked provider must never interrupt the portal.
    stopAnalytics();
  }
}

export function captureLinkClick(id: string, scope: "public" | "personal") {
  if (!allowed || isLocallyDenied() || !initialized || scope !== "public")
    return;
  try {
    posthog.capture("link_clicked", { link_id: id, link_scope: scope });
  } catch {
    // Opening a link must not depend on the analytics provider.
  }
}
