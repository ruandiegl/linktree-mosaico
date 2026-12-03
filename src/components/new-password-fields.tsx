import { useId, useRef, useState } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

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
  const [confirmationError, setConfirmationError] = useState("");

  function validateConfirmation(showError: boolean) {
    if (!password.current || !confirmation.current) return;
    const message =
      password.current.value === confirmation.current.value
        ? ""
        : "As senhas não coincidem. Repita a nova senha.";
    confirmation.current.setCustomValidity(message);
    setConfirmationError(showError ? message : "");
  }

  return (
    <>
      <Field data-invalid={!!errors?.length}>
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
          minLength={15}
          maxLength={128}
          aria-invalid={!!errors?.length}
          aria-describedby={
            errors?.length ? `${id}-help ${id}-error` : `${id}-help`
          }
          onChange={() => validateConfirmation(!!confirmation.current?.value)}
        />
        <FieldDescription id={`${id}-help`}>
          Use de 15 a 128 caracteres.
          {!required &&
            " Para gerar uma senha automaticamente, deixe os dois campos em branco."}
        </FieldDescription>
        <FieldError id={`${id}-error`}>{errors?.join(" ")}</FieldError>
      </Field>
      <Field data-invalid={!!confirmationError || !!confirmationErrors?.length}>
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
          aria-invalid={!!confirmationError || !!confirmationErrors?.length}
          aria-describedby={
            confirmationError || confirmationErrors?.length
              ? `${id}-confirmation-error`
              : undefined
          }
          onChange={() => validateConfirmation(true)}
          onBlur={() => validateConfirmation(true)}
          onInvalid={() => validateConfirmation(true)}
        />
        <FieldError id={`${id}-confirmation-error`}>
          {confirmationError || confirmationErrors?.join(" ")}
        </FieldError>
      </Field>
    </>
  );
}
