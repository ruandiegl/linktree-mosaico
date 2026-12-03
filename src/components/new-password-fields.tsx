import { useId, useRef, useState } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Check, Circle } from "lucide-react";

export function NewPasswordFields({
  name,
  label,
  errors,
  required = false,
  disabled = false,
  confirmationErrors,
}: {
  name: string;
  label: string;
  errors?: string[];
  required?: boolean;
  disabled?: boolean;
  confirmationErrors?: string[];
}) {
  const id = useId();
  const password = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLInputElement>(null);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmationTouched, setConfirmationTouched] = useState(false);
  const [state, setState] = useState({
    length: 0,
    confirmed: false,
    matches: false,
  });
  function sync() {
    const value = password.current?.value || "";
    const repeated = confirmation.current?.value || "";
    setState({
      length: value.length,
      confirmed: !!repeated,
      matches: !!value && value === repeated,
    });
  }
  const passwordError =
    errors?.join(" ") ||
    (passwordTouched &&
      (!state.length && required
        ? "Crie uma senha com pelo menos 8 caracteres."
        : state.length > 0 && state.length < 8
          ? "Use pelo menos 8 caracteres."
          : ""));
  const confirmationError =
    confirmationErrors?.join(" ") ||
    (confirmationTouched &&
      (!state.confirmed && (required || state.length > 0)
        ? "Repita a nova senha para confirmar."
        : state.confirmed && !state.matches
          ? "As senhas não coincidem. Repita a nova senha."
          : ""));

  return (
    <>
      <Field data-invalid={!!passwordError} data-disabled={disabled}>
        <FieldLabel htmlFor={id}>
          {label}
          {!required && " (opcional)"}
        </FieldLabel>
        <Input
          ref={password}
          id={id}
          name={name}
          type="password"
          autoComplete="new-password"
          required={required}
          disabled={disabled}
          minLength={8}
          maxLength={128}
          data-required-message="Crie uma senha com pelo menos 8 caracteres."
          aria-invalid={!!passwordError}
          aria-describedby={
            passwordError ? `${id}-help ${id}-error` : `${id}-help`
          }
          onChange={sync}
          onBlur={() => {
            sync();
            setPasswordTouched(true);
          }}
        />
        <FieldDescription id={`${id}-help`}>
          Use de 8 a 128 caracteres.
          {!required &&
            " Para gerar uma senha automaticamente, deixe os dois campos em branco."}
        </FieldDescription>
        <FieldError id={`${id}-error`}>{passwordError}</FieldError>
      </Field>
      <Field data-invalid={!!confirmationError} data-disabled={disabled}>
        <FieldLabel htmlFor={`${id}-confirmation`}>
          Confirmar nova senha
        </FieldLabel>
        <Input
          ref={confirmation}
          id={`${id}-confirmation`}
          name={`${name}Confirmation`}
          type="password"
          autoComplete="new-password"
          required={required}
          disabled={disabled}
          maxLength={128}
          data-required-message="Repita a nova senha para confirmar."
          aria-invalid={!!confirmationError}
          aria-describedby={
            confirmationError ? `${id}-confirmation-error` : undefined
          }
          onChange={sync}
          onBlur={() => {
            sync();
            setConfirmationTouched(true);
          }}
        />
        <FieldError id={`${id}-confirmation-error`}>
          {confirmationError}
        </FieldError>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Badge variant={state.length >= 8 ? "default" : "outline"}>
          {state.length >= 8 ? (
            <Check aria-hidden="true" />
          ) : (
            <Circle aria-hidden="true" />
          )}
          8 caracteres ou mais
        </Badge>
        <Badge variant={state.matches ? "default" : "outline"}>
          {state.matches ? (
            <Check aria-hidden="true" />
          ) : (
            <Circle aria-hidden="true" />
          )}
          Senhas iguais
        </Badge>
      </div>
    </>
  );
}
