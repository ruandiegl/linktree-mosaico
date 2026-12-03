import { useEffect, useState, type FormEvent } from "react";
import { Copy, KeyRound, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, refreshData, reauthenticate } from "@/lib/api";
import { useFormValidation } from "@/lib/form-validation";
import { Busy, Choice, Failure } from "@/components/common";
import { NewPasswordFields } from "@/components/new-password-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Role } from "@/lib/types";

type Target = {
  id: string;
  user: { id: string; displayName: string; emailNormalized: string };
};
export function MemberCredentialsDialog({
  target,
  role,
  onClose,
}: {
  target: Target | "new";
  role: Role;
  onClose: () => void;
}) {
  const creating = target === "new";
  const [memberRole, setMemberRole] = useState("MEMBER");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [issued, setIssued] = useState<{ email: string; password?: string }>();
  useEffect(() => {
    if (!issued) return;
    const timer = setTimeout(onClose, 60000);
    return () => clearTimeout(timer);
  }, [issued, onClose]);
  const validation = useFormValidation();
  const fields = {
    ...(error instanceof ApiError ? error.fieldErrors : {}),
    ...validation.errors,
  };
  const inlineFields = [
    "password",
    "passwordConfirmation",
    "reason",
    ...(creating ? ["name", "email", "reauthPassword"] : []),
  ];
  const unmappedError = Object.keys(fields).some(
    (field) => !inlineFields.includes(field),
  );
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || issued) return;
    const form = event.currentTarget;
    if (!validation.validate(form, "password")) return;
    const data = new FormData(form);
    setPending(true);
    setError(undefined);
    try {
      if (creating)
        await reauthenticate(String(data.get("reauthPassword") || ""));
      const result = await api<{ generatedPassword?: string }>(
        creating ? "/admin/members" : `/admin/members/${target.id}/password`,
        "POST",
        {
          ...(creating
            ? {
                name: data.get("name"),
                email: data.get("email"),
                role: memberRole,
              }
            : { confirmedTargetId: target.user.id }),
          password: data.get("password") || undefined,
          reason: data.get("reason"),
        },
      );
      form.reset();
      setIssued({
        email: creating
          ? String(data.get("email"))
          : target.user.emailNormalized,
        password: result.generatedPassword,
      });
      toast.success(
        creating
          ? "Usuário criado."
          : "Senha redefinida. Sessões anteriores encerradas.",
      );
      void refreshData();
    } catch (cause) {
      setError(cause as Error);
    } finally {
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
          <DialogTitle>
            {issued
              ? creating
                ? "Usuário criado"
                : "Senha redefinida"
              : creating
                ? "Criar usuário"
                : "Redefinir senha"}
          </DialogTitle>
          <DialogDescription>
            {issued
              ? "O acesso já está disponível. Entregue a credencial por um canal seguro. Esta tela fecha em 60 segundos."
              : creating
                ? "Crie o acesso à Mosaico sem precisar enviar um convite."
                : `${target.user.displayName} — ${target.user.emailNormalized}. A senha anterior deixará de funcionar e todas as sessões dessa conta serão encerradas.`}
          </DialogDescription>
        </DialogHeader>
        {issued ? (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="issued-email">Email de acesso</FieldLabel>
              <Input id="issued-email" value={issued.email} readOnly />
            </Field>
            {issued.password ? (
              <>
                <Field>
                  <FieldLabel htmlFor="issued-password">
                    Senha gerada, exibição única
                  </FieldLabel>
                  <Input
                    id="issued-password"
                    value={issued.password}
                    readOnly
                    autoComplete="off"
                  />
                  <FieldDescription>
                    Depois de fechar, essa senha não poderá ser consultada
                    novamente.
                  </FieldDescription>
                </Field>
                <Button
                  variant="outline"
                  onClick={() =>
                    void navigator.clipboard.writeText(issued.password!).then(
                      () => toast.success("Senha copiada."),
                      () =>
                        toast.error(
                          "Não foi possível copiar. Selecione a senha e copie manualmente.",
                        ),
                    )
                  }
                >
                  <Copy data-icon="inline-start" />
                  Copiar senha
                </Button>
              </>
            ) : (
              <p>A pessoa deve entrar com a senha que você definiu.</p>
            )}
          </FieldGroup>
        ) : (
          <form
            id="member-credentials-form"
            noValidate
            onSubmit={save}
            onInputCapture={(event) => {
              validation.clearField(event);
              setError(undefined);
            }}
          >
            <FieldGroup>
              {creating && (
                <>
                  <Field data-invalid={!!fields?.name}>
                    <FieldLabel htmlFor="member-name">Nome</FieldLabel>
                    <Input
                      id="member-name"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={100}
                      aria-invalid={!!fields?.name}
                    />
                    <FieldError>{fields?.name?.join(" ")}</FieldError>
                  </Field>
                  <Field data-invalid={!!fields?.email}>
                    <FieldLabel htmlFor="member-email">Email</FieldLabel>
                    <Input
                      id="member-email"
                      name="email"
                      type="email"
                      autoComplete="off"
                      required
                      aria-invalid={!!fields?.email}
                    />
                    <FieldError>{fields?.email?.join(" ")}</FieldError>
                  </Field>
                  <Choice
                    label="Papel"
                    value={memberRole}
                    onChange={setMemberRole}
                    options={[
                      { value: "MEMBER", label: "Colaborador" },
                      { value: "EDITOR", label: "Editor do catálogo" },
                      ...(role === "OWNER"
                        ? [{ value: "ADMIN", label: "Administrador" }]
                        : []),
                    ]}
                  />
                </>
              )}
              <NewPasswordFields
                name="password"
                label={creating ? "Senha inicial" : "Nova senha"}
                errors={fields?.password}
                confirmationErrors={fields?.passwordConfirmation}
                disabled={pending}
              />
              <Field data-invalid={!!fields?.reason}>
                <FieldLabel htmlFor="member-reason">Motivo</FieldLabel>
                <Textarea
                  id="member-reason"
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={2}
                  placeholder={
                    creating
                      ? "Ex.: entrada na equipe"
                      : "Ex.: recuperação de acesso solicitada"
                  }
                  aria-invalid={!!fields?.reason}
                />
                <FieldError>{fields?.reason?.join(" ")}</FieldError>
              </Field>
              {creating && (
                <Field data-invalid={!!fields.reauthPassword}>
                  <FieldLabel htmlFor="member-reauth">
                    Sua senha para confirmar
                  </FieldLabel>
                  <Input
                    id="member-reauth"
                    name="reauthPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                    aria-invalid={!!fields.reauthPassword}
                    aria-describedby={
                      fields.reauthPassword ? "member-reauth-error" : undefined
                    }
                  />
                  <FieldError id="member-reauth-error">
                    {fields.reauthPassword?.join(" ")}
                  </FieldError>
                </Field>
              )}
              {error && (unmappedError || !Object.keys(fields).length) && (
                <Failure error={error} />
              )}
            </FieldGroup>
          </form>
        )}
        <DialogFooter>
          {issued ? (
            <Button onClick={onClose}>Concluir</Button>
          ) : (
            <>
              <Button variant="outline" disabled={pending} onClick={onClose}>
                Cancelar
              </Button>
              <Button form="member-credentials-form" disabled={pending}>
                {pending ? (
                  <Busy />
                ) : (
                  <>
                    {creating ? (
                      <UserPlus data-icon="inline-start" />
                    ) : (
                      <KeyRound data-icon="inline-start" />
                    )}
                    {creating ? "Criar usuário" : "Redefinir senha"}
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
