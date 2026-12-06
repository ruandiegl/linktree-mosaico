import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api, useApi, queryClient } from "@/lib/api";
import {
  permitAnalytics,
  withdrawAnalytics,
  captureUiInteraction,
  setAnalyticsOverlay,
} from "@/lib/analytics";
import { Brand, Failure } from "@/components/common";

type Policy = {
  version: number;
  content: string;
  cookies: { name: string; duration: string; purpose: string }[];
};
export type CookiePreferences = {
  recorded: boolean;
  policyVersion: number;
  analytics: boolean;
};

async function saveChoice(preferences: CookiePreferences, analytics: boolean) {
  if (!analytics) withdrawAnalytics();
  try {
    await api("/cookie-preferences", "POST", {
      policyVersion: preferences.policyVersion,
      action: analytics
        ? "ACCEPTED"
        : preferences.analytics
          ? "WITHDRAWN"
          : "REJECTED",
      analytics,
    });
    if (analytics) permitAnalytics();
  } finally {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cookies"] }),
      queryClient.invalidateQueries({ queryKey: ["policy"] }),
    ]);
  }
}

export function CookieDetails() {
  const policy = useApi<Policy>(["policy"], "/public/cookie-policy");
  return (
    <div className="flex flex-col gap-5">
      {policy.error ? (
        <Failure error={policy.error} />
      ) : (
        <p>{policy.data?.content}</p>
      )}
      <Badge variant="secondary">
        <ShieldCheck data-icon="inline-start" /> Sua escolha fica com você
      </Badge>
      <div className="flex flex-col gap-4">
        {policy.data?.cookies.map((cookie) => (
          <div key={cookie.name}>
            <p className="font-medium break-all">{cookie.name}</p>
            <p className="text-sm text-muted-foreground">
              {cookie.purpose}. Duração: {cookie.duration}.
            </p>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        As estatísticas opcionais do PostHog medem visitas, nomes dos links
        públicos acessados, redes sociais e uso dos controles. Na página
        pública, coordenadas de cliques formam um mapa visual. Não enviamos
        senhas, conteúdo dos formulários, destinos ou conteúdo dos links
        pessoais. Você pode retirar sua autorização aqui.
      </p>
    </div>
  );
}

function CookieChoices({
  preferences,
  onSaved,
}: {
  preferences: CookiePreferences;
  onSaved: () => void;
}) {
  const id = useId();
  const [analytics, setAnalytics] = useState(preferences.analytics);
  const [pending, setPending] = useState(false);
  async function save() {
    setPending(true);
    try {
      await saveChoice(preferences, analytics);
      onSaved();
      toast.success("Preferências salvas.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="flex flex-col gap-5">
      <FieldGroup>
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={`${id}-necessary`}>
              Cookies necessários
            </FieldLabel>
            <FieldDescription>
              Mantêm seu acesso seguro e lembram esta escolha.
            </FieldDescription>
          </FieldContent>
          <Switch
            id={`${id}-necessary`}
            checked
            disabled
            aria-label="Cookies necessários, sempre ativos"
          />
        </Field>
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={`${id}-analytics`}>
              Estatísticas de uso
            </FieldLabel>
            <FieldDescription id={`${id}-description`}>
              Medir visitas, links públicos acessados, redes sociais e mapa de
              cliques da página pública.
            </FieldDescription>
          </FieldContent>
          <Switch
            id={`${id}-analytics`}
            checked={analytics}
            onCheckedChange={setAnalytics}
            disabled={pending}
            aria-describedby={`${id}-description`}
          />
        </Field>
      </FieldGroup>
      <Button disabled={pending} onClick={save}>
        {pending ? "Salvando…" : "Salvar preferências"}
      </Button>
    </div>
  );
}

export function CookiePreferencesButton() {
  const [open, setOpenState] = useState(false);
  const overlayId = useId();
  function setOpen(value: boolean) {
    setAnalyticsOverlay(overlayId, value);
    setOpenState(value);
  }
  useEffect(() => () => setAnalyticsOverlay(overlayId, false), [overlayId]);
  const choice = useApi<CookiePreferences>(["cookies"], "/cookie-preferences");
  return (
    <>
      <Button
        variant="link"
        size="sm"
        data-analytics-control="cookie_preferences_opened"
        onClick={() => {
          setOpen(true);
          captureUiInteraction("cookie_preferences_opened");
        }}
      >
        Preferências de cookies
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Cookies, do seu jeito</DialogTitle>
            <DialogDescription>
              O essencial mantém o site funcionando. As estatísticas são uma
              escolha sua.
            </DialogDescription>
          </DialogHeader>
          {choice.error ? (
            <Failure error={choice.error} />
          ) : (
            choice.data && (
              <CookieChoices
                key={`${open}-${choice.data.analytics}-${choice.data.policyVersion}`}
                preferences={choice.data}
                onSaved={() => setOpen(false)}
              />
            )
          )}
          <Button variant="link" asChild>
            <Link to="/privacidade/cookies" onClick={() => setOpen(false)}>
              Ler a política de cookies
            </Link>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CookieNotice({ compact = false }: { compact?: boolean }) {
  const preferences = useApi<CookiePreferences>(
    ["cookies"],
    "/cookie-preferences",
  );
  const [pending, setPending] = useState(false);
  if (!preferences.data || preferences.data.recorded) return null;
  async function choose(analytics: boolean) {
    setPending(true);
    try {
      await saveChoice(preferences.data!, analytics);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  const actions = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void choose(false)}
      >
        Só necessários
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void choose(true)}
      >
        Permitir estatísticas
      </Button>
    </div>
  );
  const description = (
    <p>
      Cookies necessários mantêm seu acesso seguro. Com sua autorização, medimos
      visitas e cliques. <Link to="/privacidade/cookies">Saiba mais</Link>
    </p>
  );
  if (compact)
    return (
      <aside className="cookie-inline" aria-label="Aviso de cookies">
        {description}
        {actions}
      </aside>
    );
  return (
    <aside className="cookie-notice" aria-label="Aviso de cookies">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cookie /> Sua privacidade vem junto.
          </CardTitle>
        </CardHeader>
        <CardContent>{description}</CardContent>
        <CardFooter>{actions}</CardFooter>
      </Card>
    </aside>
  );
}

export function CookiePolicy() {
  return (
    <main className="public-page">
      <Brand />
      <Card>
        <CardHeader>
          <CardTitle>Política de cookies</CardTitle>
        </CardHeader>
        <CardContent>
          <CookieDetails />
        </CardContent>
        <CardFooter>
          <CookiePreferencesButton />
          <Button asChild variant="outline">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
