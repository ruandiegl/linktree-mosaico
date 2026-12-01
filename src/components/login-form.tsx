import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import { Busy, TextField, Failure } from "@/components/common";
import { api, queryClient, ApiError } from "@/lib/api";
import type { Profile } from "@/lib/types";

export function LoginForm({
  technical = false,
  onSuccess,
}: {
  technical?: boolean;
  onSuccess?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    try {
      await api("/auth/login", "POST", {
        email: data.get("email"),
        password: data.get("password"),
        context: technical ? "PLATFORM" : "PORTAL",
      });
      queryClient.clear();
      await queryClient.fetchQuery({
        queryKey: ["profile"],
        queryFn: () => api<Profile>("/auth/me"),
      });
      onSuccess?.();
      const next = params.get("next");
      const safeNext =
        next &&
        /^\/(meu-espaco|empresa|meus-links|favoritos|aparencia|minha-conta|admin)(\/|$)/.test(
          next,
        )
          ? next
          : "/";
      navigate(technical ? "/gestao" : safeNext, { replace: true });
    } catch (error) {
      setError(error as ApiError);
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={login} className="login-form">
      <FieldGroup>
        <TextField
          field="email"
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="voce@empresa.com.br"
          required
          error={error?.fieldErrors?.email}
        />
        <Field>
          <FieldLabel htmlFor="password">Senha</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              maxLength={128}
              required
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="button"
                aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Field>
        {error && <Failure error={error} />}
        <Button size="lg" disabled={pending} type="submit">
          {pending ? <Busy>Entrando</Busy> : "Entrar"}
        </Button>
        <Link className="login-help" to="/ajuda-acesso">
          Preciso de ajuda para entrar
        </Link>
      </FieldGroup>
    </form>
  );
}
export function LoginPage({ technical = false }: { technical?: boolean }) {
  return (
    <main className="simple-login">
      <Link to="/" aria-label="Voltar à Mosaico">
        <img
          src="/brand/mosaico-logo.svg"
          width="270"
          height="42"
          alt="Mosaico"
          className="login-logo"
        />
      </Link>
      <div className="login-card">
        <h1>{technical ? "Gestão técnica" : "Entre na sua conta"}</h1>
        <p>
          {technical
            ? "Acesso da equipe de desenvolvimento."
            : "Seus links, do seu jeito."}
        </p>
        <LoginForm technical={technical} />
      </div>
      <Link className="login-help" to="/">
        Voltar aos links da Mosaico
      </Link>
    </main>
  );
}
