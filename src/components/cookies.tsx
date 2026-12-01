import { useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api, useApi, queryClient } from "@/lib/api";
import { Brand, Failure } from "@/components/common";
type Policy = {
  version: number;
  content: string;
  cookies: { name: string; duration: string; purpose: string }[];
};
export function CookieDetails() {
  const policy = useApi<Policy>(["policy"], "/public/cookie-policy");
  return (
    <div className="flex flex-col gap-5">
      <p>{policy.data?.content}</p>
      <Badge variant="secondary">
        <ShieldCheck data-icon="inline-start" />
        Somente cookies necessários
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
        O portal não utiliza publicidade nem analytics opcionais. Os cookies de
        preferência não autenticam sua conta.
      </p>
    </div>
  );
}
export function CookiePreferencesButton() {
  const [open, setOpen] = useState(false);
  const choice = useApi<{ recorded: boolean; policyVersion: number }>(
    ["cookies"],
    "/cookie-preferences",
  );
  async function record() {
    try {
      await api("/cookie-preferences", "POST", {
        policyVersion: choice.data?.policyVersion,
        action: "ACKNOWLEDGED",
      });
      await queryClient.invalidateQueries({ queryKey: ["cookies"] });
      setOpen(false);
      toast.success("Preferências registradas.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  return (
    <>
      <Button variant="link" size="sm" onClick={() => setOpen(true)}>
        Preferências de cookies
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suas preferências de cookies</DialogTitle>
            <DialogDescription>
              Você pode consultar esta escolha a qualquer momento.
            </DialogDescription>
          </DialogHeader>
          <CookieDetails />
          <Button onClick={record}>Entendi e continuar</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function CookieNotice({ compact = false }: { compact?: boolean }) {
  const preferences = useApi<{ recorded: boolean; policyVersion: number }>(
    ["cookies"],
    "/cookie-preferences",
  );
  const [pending, setPending] = useState(false);
  if (!preferences.data || preferences.data.recorded) return null;
  async function acknowledge() {
    setPending(true);
    try {
      await api("/cookie-preferences", "POST", {
        policyVersion: preferences.data!.policyVersion,
        action: "ACKNOWLEDGED",
      });
      await queryClient.invalidateQueries({ queryKey: ["cookies"] });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  if (compact)
    return (
      <aside className="cookie-inline" aria-label="Aviso de cookies">
        <p>
          Usamos somente cookies necessários.{" "}
          <Link to="/privacidade/cookies">Saiba mais</Link>
        </p>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={acknowledge}
        >
          Entendi
        </Button>
      </aside>
    );
  return (
    <aside className="cookie-notice" aria-label="Aviso de cookies">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cookie />
            Sua privacidade vem junto.
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Usamos somente cookies necessários para manter seu acesso seguro e
            lembrar suas preferências.
          </p>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3">
          <Button disabled={pending} onClick={acknowledge}>
            Entendi e continuar
          </Button>
          <Button variant="link" asChild>
            <Link to="/privacidade/cookies">Saiba mais</Link>
          </Button>
        </CardFooter>
      </Card>
    </aside>
  );
}
export function CookiePolicy() {
  const policy = useApi<Policy>(["policy"], "/public/cookie-policy");
  return (
    <main className="public-page">
      <Brand />
      <Card>
        <CardHeader>
          <CardTitle>Política de cookies</CardTitle>
        </CardHeader>
        <CardContent>
          {policy.error ? <Failure error={policy.error} /> : <CookieDetails />}
        </CardContent>
        <CardFooter>
          <CookiePreferencesButton />
          <Button asChild variant="outline">
            <Link to="/app">Voltar ao portal</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
