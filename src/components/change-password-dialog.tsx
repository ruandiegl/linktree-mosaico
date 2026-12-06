import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, ApiError, queryClient } from "@/lib/api";
import { useFormValidation } from "@/lib/form-validation";
import { Failure } from "@/components/common";
import { NewPasswordFields } from "@/components/new-password-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const validation = useFormValidation();
  const fields = {
    ...(error instanceof ApiError ? error.fieldErrors : {}),
    ...validation.errors,
  };
  const currentErrors =
    error instanceof ApiError && error.code === "INVALID_CURRENT_PASSWORD"
      ? [error.message]
      : fields?.currentPassword;
  const unmappedError = Object.keys(fields).some(
    (field) =>
      !["currentPassword", "password", "passwordConfirmation"].includes(field),
  );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    if (!validation.validate(form, "password")) return;
    const data = new FormData(form);
    setPending(true);
    setError(undefined);
    try {
      await api("/me/password", "POST", {
        currentPassword: data.get("currentPassword"),
        password: data.get("password"),
        passwordConfirmation: data.get("passwordConfirmation"),
      });
      form.reset();
      await queryClient.cancelQueries();
      queryClient.clear();
      queryClient.setQueryData(["profile"], null);
      toast.success("Senha alterada. Entre novamente com a nova senha.");
      navigate("/entrar", { replace: true });
    } catch (cause) {
      setError(cause as Error);
      setPending(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        showCloseButton={!pending}
      >
        <DialogHeader>
          <DialogTitle>Trocar senha</DialogTitle>
          <DialogDescription>
            Confirme sua senha atual e escolha a nova senha. Todos os acessos à
            sua conta serão encerrados e você precisará entrar novamente.
          </DialogDescription>
        </DialogHeader>
        <form
          id="change-password-form"
          noValidate
          onSubmit={save}
          onInputCapture={(event) => {
            validation.clearField(event);
            setError(undefined);
          }}
        >
          <FieldGroup>
            <Field data-invalid={!!currentErrors?.length}>
              <FieldLabel htmlFor="current-password">Senha atual</FieldLabel>
              <Input
                id="current-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                data-required-message="Digite sua senha atual."
                maxLength={128}
                disabled={pending}
                aria-invalid={!!currentErrors?.length}
                aria-describedby={
                  currentErrors?.length ? "current-password-error" : undefined
                }
              />
              <FieldError id="current-password-error">
                {currentErrors?.join(" ")}
              </FieldError>
            </Field>
            <NewPasswordFields
              name="password"
              label="Nova senha"
              required
              disabled={pending}
              errors={fields?.password}
              confirmationErrors={fields?.passwordConfirmation}
            />
            {error &&
              !currentErrors?.length &&
              (unmappedError || !Object.keys(fields).length) && (
                <Failure error={error} />
              )}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button form="change-password-form" disabled={pending}>
            {pending ? "Salvando…" : "Salvar nova senha"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
