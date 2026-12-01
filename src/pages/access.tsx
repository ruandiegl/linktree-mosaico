import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Brand, Busy, TextField, Failure } from "@/components/common";
import { api, queryClient, useApi } from "@/lib/api";

export function AccessHelp() {
  const help = useApi<{ contact: string }>(
    ["access-help"],
    "/public/access-help",
  );
  return (
    <main className="public-page">
      <Brand />
      <Card>
        <CardHeader>
          <CardTitle>Vamos recuperar seu acesso.</CardTitle>
          <CardDescription>
            A equipe técnica pode ajudar com primeiro acesso, convite e troca de
            senha.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>
            {help.data?.contact ||
              "Entre em contato com a equipe de tecnologia da empresa."}
          </p>
          <p className="mt-4 text-muted-foreground">
            Tenha seu email corporativo em mãos. A equipe confirmará sua
            identidade e entregará a nova credencial pelo canal seguro da
            empresa.
          </p>
        </CardContent>
        <CardFooter>
          <Button asChild variant="outline">
            <Link to="/entrar">Voltar para entrar</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
export function Invite() {
  const [token] = useState(() => location.hash.slice(1));
  const [details, setDetails] = useState<{
    organization: string;
    email: string;
    provisioned: boolean;
  }>();
  const [error, setError] = useState<Error>();
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    history.replaceState(null, "", location.pathname);
    if (!token) {
      setError(new Error("Abra o link completo recebido no convite."));
      return;
    }
    fetch("/api/v1/invites/inspect", { headers: { "x-invite-token": token } })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error.message);
        setDetails(data);
      })
      .catch(setError);
  }, [token]);
  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const data = new FormData(event.currentTarget);
    try {
      await api("/invites/accept", "POST", {
        token,
        name: data.get("name"),
        password: data.get("password"),
      });
      queryClient.clear();
      navigate("/meu-espaco");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="public-page">
      <Brand />
      <Card>
        <CardHeader>
          <CardTitle>
            Seu convite para {details?.organization || "a empresa"}
          </CardTitle>
          <CardDescription>
            {details?.email || "Validando o convite recebido."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && <Failure error={error} />}{" "}
          {details?.provisioned ? (
            <form onSubmit={accept}>
              <FieldGroup>
                <TextField
                  field="name"
                  label="Como podemos chamar você?"
                  autoComplete="name"
                  required
                  maxLength={100}
                />
                <TextField
                  field="password"
                  label="Senha fornecida pela equipe técnica"
                  type="password"
                  autoComplete="current-password"
                  required
                />
                <Button disabled={pending}>
                  {pending ? <Busy /> : "Aceitar convite e entrar"}
                </Button>
              </FieldGroup>
            </form>
          ) : (
            details && (
              <p>
                Seu acesso está em preparação. Fale com a equipe técnica antes
                de aceitar o convite.
              </p>
            )
          )}
        </CardContent>
        <CardFooter>
          <Button variant="link" asChild>
            <Link to="/ajuda-acesso">Ajuda para acessar</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
