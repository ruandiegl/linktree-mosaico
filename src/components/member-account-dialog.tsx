import { useId, useState, type FormEvent } from "react";
import { Power, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, refreshData } from "@/lib/api";
import { Busy, Choice, Failure, TextField } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";

type Person = {
  id: string;
  version: number;
  user: { id: string; displayName: string; emailNormalized: string };
};
export function MemberAccountDialog({
  target,
  action,
  replacements,
  defaultReplacement,
  onClose,
}: {
  target: Person;
  action: "disable" | "activate" | "delete";
  replacements: Person[];
  defaultReplacement: string;
  onClose: () => void;
}) {
  const formId = useId();
  const [replacement, setReplacement] = useState(defaultReplacement);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const deleting = action === "delete";
  const activating = action === "activate";
  const label = deleting
    ? "Excluir conta"
    : activating
      ? "Reativar conta"
      : "Desativar conta";
  const fields = error instanceof ApiError ? error.fieldErrors : undefined;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    try {
      await api(
        `/admin/members/${target.id}/${deleting ? "account" : "account-status"}`,
        deleting ? "DELETE" : "PATCH",
        {
          version: target.version,
          confirmedTargetId: target.user.id,
          reason: data.get("reason"),
          ...(deleting
            ? { confirmedEmail: email }
            : { status: activating ? "ACTIVE" : "DISABLED" }),
          ...(!activating && replacement !== "none"
            ? { replacementMembershipId: replacement }
            : {}),
        },
      );
      toast.success(
        deleting
          ? "Conta excluída."
          : activating
            ? "Conta reativada."
            : "Conta desativada. Sessões encerradas.",
      );
      void refreshData();
      onClose();
    } catch (cause) {
      setError(cause as Error);
      if (cause instanceof ApiError && cause.status === 409) void refreshData();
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
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {target.user.displayName} — {target.user.emailNormalized}.{" "}
            {deleting
              ? "A conta e o espaço pessoal serão excluídos definitivamente. Os links oficiais serão preservados. Esta ação não pode ser desfeita."
              : activating
                ? "A pessoa poderá entrar novamente. Sessões encerradas não serão restauradas."
                : "A pessoa perderá o acesso e suas sessões serão encerradas. Você poderá reativar a conta. Após 30 dias desativada, os dados pessoais podem ser apagados pela política de retenção."}
          </DialogDescription>
        </DialogHeader>
        <form id={formId} onSubmit={save}>
          <FieldGroup>
            {!activating && (
              <Choice
                label="Responsável pelos links oficiais"
                value={replacement}
                onChange={setReplacement}
                options={[
                  { value: "none", label: "Nenhuma transferência" },
                  ...replacements
                    .filter((person) => person.id !== target.id)
                    .map((person) => ({
                      value: person.id,
                      label: person.user.displayName,
                    })),
                ]}
              />
            )}
            <TextField
              field="reason"
              label="Motivo"
              required
              minLength={3}
              maxLength={500}
              error={fields?.reason}
            />
            {deleting && (
              <TextField
                field="confirmedEmail"
                label="Digite o email da conta para excluir"
                description={target.user.emailNormalized}
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fields?.confirmedEmail}
              />
            )}
            {error && <Failure error={error} />}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            form={formId}
            size="sm"
            variant={activating ? "default" : "destructive"}
            disabled={
              pending ||
              (deleting &&
                email.trim().toLowerCase() !== target.user.emailNormalized)
            }
          >
            {pending ? (
              <Busy />
            ) : (
              <>
                {deleting ? (
                  <Trash2 data-icon="inline-start" />
                ) : activating ? (
                  <UserCheck data-icon="inline-start" />
                ) : (
                  <Power data-icon="inline-start" />
                )}
                {label}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
