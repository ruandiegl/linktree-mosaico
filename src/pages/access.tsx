import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  LayoutGrid,
  Link2,
  Star,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import { Brand, Busy, TextField, Failure } from "@/components/common";
import { api, queryClient, useApi, ApiError } from "@/lib/api";
import type { Profile } from "@/lib/types";

export function Login() {
  const [params] = useSearchParams();
  const context = params.get("context") === "PLATFORM" ? "PLATFORM" : "PORTAL";
  const navigate = useNavigate();
  const profile = useApi<Profile>(["profile"], "/auth/me");
  const [visible, show] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();
  useEffect(() => {
    if (profile.data?.context === context)
      navigate(context === "PLATFORM" ? "/gestao" : "/app", { replace: true });
  }, [profile.data, context, navigate]);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const values = new FormData(event.currentTarget);
    try {
      await api("/auth/login", "POST", {
        email: values.get("email"),
        password: values.get("password"),
        context,
      });
      queryClient.clear();
      await queryClient.fetchQuery({
        queryKey: ["profile"],
        queryFn: () => api("/auth/me"),
      });
      const next = params.get("next");
      navigate(
        context === "PLATFORM"
          ? "/gestao"
          : next?.startsWith("/app") && !next.startsWith("//")
            ? next
            : "/app",
      );
    } catch (error) {
      setError(error as ApiError);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="access-page">
      <section className="access-story">
        <Brand />
        <div className="access-message">
          <div className="mosaic-art" aria-hidden="true">
            <span>
              <LayoutGrid />
            </span>
            <span>
              <Link2 />
            </span>
            <span>
              <Star />
            </span>
            <span>
              <Palette />
            </span>
          </div>
          <h1>
            Seu trabalho.
            <br />
            Tudo conectado.
          </h1>
          <p>
            As ferramentas da equipe e os seus atalhos favoritos, juntos em um
            espaço que é seu.
          </p>
          <div className="access-signature">
            <ShieldCheck />
            <span>Um espaço privado da Mosaico Labs.</span>
          </div>
        </div>
        <span className="access-bottom">
          Menos procura. Mais possibilidades.
        </span>
      </section>
      <main className="access-form">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>
              {context === "PLATFORM"
                ? "Gestão técnica"
                : "Bom ter você por aqui."}
            </CardTitle>
            <CardDescription>
              {context === "PLATFORM"
                ? "Acesso exclusivo da equipe de programadores."
                : "Entre com sua conta para abrir seu espaço de trabalho."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form id="login-form" onSubmit={login}>
              <FieldGroup>
                <TextField
                  label="Email corporativo"
                  field="email"
                  type="email"
                  placeholder="voce@empresa.com.br"
                  autoComplete="username"
                  required
                  error={error?.fieldErrors?.email}
                />
                <Field data-invalid={!!error?.fieldErrors?.password}>
                  <FieldLabel htmlFor="password">Senha</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="password"
                      name="password"
                      type={visible ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      maxLength={128}
                      aria-invalid={!!error?.fieldErrors?.password}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="button"
                        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                        onClick={() => show(!visible)}
                      >
                        {visible ? <EyeOff /> : <Eye />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>
                {error && <Failure error={error} />}
                <Button type="submit" size="lg" disabled={pending}>
                  {pending ? <Busy>Entrando</Busy> : "Entrar no meu espaço"}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
          <CardFooter className="flex-col items-start gap-4">
            <Link
              to="/ajuda-acesso"
              className="text-sm underline underline-offset-4"
            >
              Precisa de ajuda para entrar?
            </Link>
            <p className="text-sm text-muted-foreground">
              Seu acesso e sua senha são administrados pela equipe de
              tecnologia.
            </p>
          </CardFooter>
        </Card>
        <Link
          to={context === "PLATFORM" ? "/entrar" : "/entrar?context=PLATFORM"}
          className="text-sm text-muted-foreground"
        >
          {context === "PLATFORM"
            ? "Voltar para o portal"
            : "Acesso da equipe técnica"}
        </Link>
      </main>
    </div>
  );
}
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
      navigate("/app");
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
