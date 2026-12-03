import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Plus,
  ShieldCheck,
  Search,
  Copy,
  UserPlus,
  KeyRound,
  RefreshCw,
  Power,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ManagementHeader,
  ManagementMenu,
  ManagementSection,
} from "@/components/management";
import {
  Mail,
  UserRound,
  ClipboardList,
  ChevronDown,
  Settings,
} from "lucide-react";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Busy,
  Blank,
  Loading,
  Failure,
  TextField,
  Choice,
  roleName,
} from "@/components/common";
import { api, ApiError, useApi, refreshData, reauthenticate } from "@/lib/api";
import { useFormValidation } from "@/lib/form-validation";
import type { Profile, Role } from "@/lib/types";
import { usePagedApi } from "@/lib/pagination";
import { CorporateAppearance } from "@/components/corporate-appearance";
import { MemberCredentialsDialog } from "@/components/member-credentials-dialog";
import { NewPasswordFields } from "@/components/new-password-fields";
import { MemberAccountDialog } from "@/components/member-account-dialog";

type Account = {
  id: string;
  emailNormalized: string;
  displayName: string;
  status: string;
  platformRole: string;
};
type Member = {
  id: string;
  role: Role;
  status: string;
  version: number;
  user: Account;
  canResetPassword: boolean;
  passwordResetUnavailableReason?: string;
  canManageAccount: boolean;
  accountManagementUnavailableReason?: string;
};
type Invite = {
  id: string;
  emailNormalized: string;
  role: Role;
  status: string;
  version: number;
  expiresAt: string;
};
const statusLabel: Record<string, string> = {
  ACTIVE: "Ativo",
  DISABLED: "Desativado",
  SUSPENDED: "Suspenso",
  PENDING_ACTIVATION: "Aguardando ativação",
  PENDING: "Pendente",
  ACCEPTED: "Aceito",
  REVOKED: "Revogado",
  EXPIRED: "Expirado",
};

export function MembersPage({ profile }: { profile: Profile }) {
  const members = usePagedApi<Member>(["members"], "/admin/members");
  const invites = usePagedApi<Invite>(["invites"], "/admin/invites");
  const eligible = useApi<{ data: Member[] }>(
    ["eligible"],
    "/admin/members?eligible=true",
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const [credentialsTarget, setCredentialsTarget] = useState<Member | "new">();
  const [accountAction, setAccountAction] = useState<{
    member: Member;
    action: "disable" | "activate" | "delete";
  }>();
  const closeCredentials = useCallback(
    () => setCredentialsTarget(undefined),
    [],
  );
  const [role, setRole] = useState("MEMBER");
  const [target, setTarget] = useState<Member>();
  const [memberRole, setMemberRole] = useState("MEMBER");
  const [memberStatus, setMemberStatus] = useState("ACTIVE");
  const [replacement, setReplacement] = useState("none");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  async function run(action: () => Promise<unknown>, message: string) {
    setPending(true);
    setError(undefined);
    try {
      await action();
      await refreshData();
      toast.success(message);
      setTarget(undefined);
      setInviteOpen(false);
    } catch (error) {
      setError(error as Error);
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(
      () => api("/admin/invites", "POST", { email: data.get("email"), role }),
      "Convite preparado para envio.",
    );
  }
  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    void run(
      () =>
        api(`/admin/members/${target.id}`, "PATCH", {
          version: target.version,
          role: memberRole,
          status: memberStatus,
          replacementMembershipId:
            replacement === "none" ? undefined : replacement,
        }),
      "Acesso atualizado.",
    );
  }
  return (
    <>
      <ManagementHeader
        title="Pessoas e acessos"
        description="Cada pessoa com seu acesso. Cada espaço com sua privacidade."
      >
        <Button onClick={() => setCredentialsTarget("new")}>
          <UserPlus data-icon="inline-start" />
          Criar usuário
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setError(undefined);
            setInviteOpen(true);
          }}
        >
          <Mail data-icon="inline-start" />
          Convidar pessoa
        </Button>
      </ManagementHeader>
      {members.isPending ? (
        <Loading />
      ) : members.error ? (
        <Failure error={members.error} />
      ) : (
        <ManagementSection title="Sua equipe">
          <ItemGroup aria-label="Pessoas da equipe">
            {members.data?.data.map((member) => (
              <Item
                key={member.id}
                role="listitem"
                variant="linktree"
                size="linktree"
              >
                <ItemMedia variant="linktree">
                  <UserRound aria-hidden="true" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{member.user.displayName}</ItemTitle>
                  <ItemDescription>
                    {member.user.emailNormalized}
                  </ItemDescription>
                  <div className="management-meta">
                    <span>{roleName[member.role]}</span>
                    <Badge
                      variant={
                        member.status === "ACTIVE" ? "secondary" : "outline"
                      }
                    >
                      {
                        statusLabel[
                          member.user.status === "DISABLED"
                            ? "DISABLED"
                            : member.status
                        ]
                      }
                    </Badge>
                  </div>
                </ItemContent>
                <ItemActions>
                  <ManagementMenu
                    label={"Opções de " + member.user.displayName}
                  >
                    <DropdownMenuItem
                      disabled={
                        member.role === "OWNER" ||
                        member.id === profile.membershipId ||
                        (profile.role !== "OWNER" && member.role === "ADMIN")
                      }
                      onSelect={() => {
                        setTarget(member);
                        setMemberRole(member.role);
                        setMemberStatus(member.status);
                        setError(undefined);
                      }}
                    >
                      <Settings />
                      Gerenciar acesso
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!member.canResetPassword}
                      title={member.passwordResetUnavailableReason}
                      onSelect={() => setCredentialsTarget(member)}
                    >
                      <KeyRound />
                      Redefinir senha
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!member.canManageAccount}
                      title={member.accountManagementUnavailableReason}
                      variant={
                        member.user.status !== "ACTIVE" ||
                        member.status !== "ACTIVE"
                          ? "default"
                          : "destructive"
                      }
                      onSelect={() =>
                        setAccountAction({
                          member,
                          action:
                            member.user.status !== "ACTIVE" ||
                            member.status !== "ACTIVE"
                              ? "activate"
                              : "disable",
                        })
                      }
                    >
                      {member.user.status !== "ACTIVE" ||
                      member.status !== "ACTIVE" ? (
                        <UserCheck />
                      ) : (
                        <Power />
                      )}
                      {member.user.status !== "ACTIVE" ||
                      member.status !== "ACTIVE"
                        ? "Reativar conta"
                        : "Desativar conta"}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={!member.canManageAccount}
                      title={member.accountManagementUnavailableReason}
                      onSelect={() =>
                        setAccountAction({ member, action: "delete" })
                      }
                    >
                      <Trash2 />
                      Excluir conta
                    </DropdownMenuItem>
                  </ManagementMenu>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
          {members.pager}
        </ManagementSection>
      )}
      <ManagementSection
        title="Convites enviados"
        description="Convide quem já tem uma conta ou crie um novo usuário acima."
      >
        {invites.isPending ? (
          <Loading />
        ) : invites.error ? (
          <Failure error={invites.error} />
        ) : !invites.data?.data.length ? (
          <Blank
            title="Nenhum convite enviado"
            description="Os convites para sua equipe aparecerão aqui."
          />
        ) : (
          <>
            <ItemGroup aria-label="Convites da equipe">
              {invites.data.data.map((invite) => (
                <Item
                  key={invite.id}
                  role="listitem"
                  variant="linktree"
                  size="linktree"
                >
                  <ItemMedia variant="linktree">
                    <Mail aria-hidden="true" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{invite.emailNormalized}</ItemTitle>
                    <ItemDescription>
                      {statusLabel[invite.status]} — válido até{" "}
                      {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ManagementMenu
                      label={"Opções do convite para " + invite.emailNormalized}
                    >
                      <DropdownMenuItem
                        disabled={pending || invite.status === "ACCEPTED"}
                        onSelect={() =>
                          void run(
                            () =>
                              api(
                                "/admin/invites/" + invite.id + "/resend",
                                "POST",
                                { version: invite.version },
                              ),
                            "Novo convite preparado.",
                          )
                        }
                      >
                        <RefreshCw />
                        Reenviar convite
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={pending || invite.status !== "PENDING"}
                        onSelect={() =>
                          void run(
                            () =>
                              api(
                                "/admin/invites/" + invite.id + "/revoke",
                                "POST",
                                { version: invite.version },
                              ),
                            "Convite revogado.",
                          )
                        }
                      >
                        Revogar convite
                      </DropdownMenuItem>
                    </ManagementMenu>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
            {invites.pager}
          </>
        )}
      </ManagementSection>
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convidar para a equipe</DialogTitle>
            <DialogDescription>
              O convite vale por 72 horas. A senha será fornecida pela equipe
              técnica.
            </DialogDescription>
          </DialogHeader>
          <form id="invite-form" onSubmit={invite}>
            <FieldGroup>
              <TextField
                field="email"
                label="Email corporativo"
                type="email"
                required
              />
              <Choice
                label="Papel inicial"
                value={role}
                options={[
                  { value: "MEMBER", label: "Colaborador" },
                  { value: "EDITOR", label: "Editor do catálogo" },
                ]}
                onChange={setRole}
              />
              {error && <Failure error={error} />}
            </FieldGroup>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancelar
            </Button>
            <Button form="invite-form" disabled={pending}>
              {pending ? <Busy /> : "Criar convite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open) setTarget(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerenciar {target?.user.displayName}</DialogTitle>
            <DialogDescription>
              {target?.user.emailNormalized}. Suspender encerra as sessões
              imediatamente.
            </DialogDescription>
          </DialogHeader>
          <form id="member-form" onSubmit={update}>
            <FieldGroup>
              <Choice
                label="Papel"
                value={memberRole}
                options={[
                  "MEMBER",
                  "EDITOR",
                  ...(profile.role === "OWNER" ? ["ADMIN"] : []),
                ].map((value) => ({ value, label: roleName[value] }))}
                onChange={setMemberRole}
              />
              <Choice
                label="Acesso"
                value={memberStatus}
                options={[
                  { value: "ACTIVE", label: "Ativo" },
                  { value: "SUSPENDED", label: "Suspenso" },
                ]}
                onChange={setMemberStatus}
              />
              <Choice
                label="Realocar links oficiais, se necessário"
                value={replacement}
                options={[
                  { value: "none", label: "Nenhuma realocação" },
                  ...(eligible.data?.data
                    .filter(
                      (member) =>
                        member.id !== target?.id &&
                        member.status === "ACTIVE" &&
                        member.role !== "MEMBER",
                    )
                    .map((member) => ({
                      value: member.id,
                      label: member.user.displayName,
                    })) || []),
                ]}
                onChange={setReplacement}
              />
              {error && <Failure error={error} />}
            </FieldGroup>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(undefined)}>
              Cancelar
            </Button>
            <Button form="member-form" disabled={pending}>
              Salvar acesso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {credentialsTarget && (
        <MemberCredentialsDialog
          target={credentialsTarget}
          role={profile.role!}
          onClose={closeCredentials}
        />
      )}
      {accountAction && (
        <MemberAccountDialog
          target={
            members.data?.data.find(
              (member) => member.id === accountAction.member.id,
            ) || accountAction.member
          }
          action={accountAction.action}
          replacements={eligible.data?.data || []}
          defaultReplacement={profile.membershipId || "none"}
          onClose={() => setAccountAction(undefined)}
        />
      )}
    </>
  );
}

export function TechnicalPage() {
  const validation = useFormValidation();
  const [search, setSearch] = useState("");
  const users = usePagedApi<Account>(
    ["technical-users", search],
    `/platform/users?q=${encodeURIComponent(search)}`,
  );
  const [target, setTarget] = useState<Account | "new">();
  const [operation, setOperation] = useState<
    "password" | "status" | "sessions"
  >("password");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [secret, setSecret] = useState<string>();
  const fields = {
    ...(error instanceof ApiError ? error.fieldErrors : {}),
    ...validation.errors,
  };
  const inlineFields = [
    "reason",
    ...(operation === "password"
      ? ["password", "newPassword", "newPasswordConfirmation"]
      : []),
    ...(target === "new"
      ? ["name", "email", "reauthPassword"]
      : operation !== "password"
        ? ["reauthPassword"]
        : []),
  ];
  const unmappedError = Object.keys(fields).some(
    (field) => !inlineFields.includes(field),
  );
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(undefined), 60000);
    return () => clearTimeout(timer);
  }, [secret]);
  function close() {
    validation.reset();
    setTarget(undefined);
    setSecret(undefined);
    setError(undefined);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !validation.validate(event.currentTarget, "newPassword"))
      return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    try {
      if (target === "new" || operation !== "password")
        await reauthenticate(String(form.get("reauthPassword") || ""));
      const reason = form.get("reason");
      let result;
      if (target === "new")
        result = await api("/platform/users", "POST", {
          email: form.get("email"),
          name: form.get("name"),
          password: form.get("newPassword") || undefined,
          reason,
        });
      else if (target)
        result = await api(
          `/platform/users/${target.id}/${operation === "password" ? "password" : operation === "sessions" ? "revoke-sessions" : "status"}`,
          operation === "status" ? "PATCH" : "POST",
          {
            password: form.get("newPassword") || undefined,
            reason,
            confirmedTargetId: target.id,
            status: target.status === "DISABLED" ? "ACTIVE" : "DISABLED",
          },
        );
      await refreshData();
      toast.success("Operação registrada.");
      if (result?.generatedPassword) setSecret(result.generatedPassword);
      else close();
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <ManagementHeader
        title="Contas e credenciais"
        description="Crie contas e gerencie acessos com segurança."
      >
        <Button
          onClick={() => {
            setTarget("new");
            setOperation("password");
            setError(undefined);
          }}
        >
          <Plus data-icon="inline-start" />
          Criar conta
        </Button>
      </ManagementHeader>
      <InputGroup className="mb-6 max-w-md">
        <InputGroupInput
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Encontrar conta por nome ou email…"
          aria-label="Buscar contas"
        />
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
      </InputGroup>
      {users.isPending ? (
        <Loading />
      ) : users.error ? (
        <Failure error={users.error} />
      ) : (
        <ManagementSection
          title="Contas locais"
          description="Confira a conta antes de redefinir a senha. Outras alterações exigem confirmar sua senha."
        >
          <ItemGroup aria-label="Contas locais">
            {users.data?.data.map((user) => (
              <Item
                key={user.id}
                role="listitem"
                variant="linktree"
                size="linktree"
              >
                <ItemMedia variant="linktree">
                  <UserRound aria-hidden="true" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{user.displayName}</ItemTitle>
                  <ItemDescription>{user.emailNormalized}</ItemDescription>
                  <div className="management-meta">
                    <span>{statusLabel[user.status]}</span>
                    {user.platformRole === "DEVELOPER_ADMIN" && (
                      <Badge variant="outline">Programador</Badge>
                    )}
                  </div>
                </ItemContent>
                <ItemActions>
                  <ManagementMenu label={"Opções de " + user.displayName}>
                    <DropdownMenuItem
                      onSelect={() => {
                        setTarget(user);
                        setOperation("password");
                        setError(undefined);
                      }}
                    >
                      <KeyRound />
                      Redefinir senha
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        setTarget(user);
                        setOperation("sessions");
                        setError(undefined);
                      }}
                    >
                      Encerrar sessões
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        setTarget(user);
                        setOperation("status");
                        setError(undefined);
                      }}
                    >
                      {user.status === "DISABLED"
                        ? "Reativar acesso"
                        : "Suspender acesso"}
                    </DropdownMenuItem>
                  </ManagementMenu>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
          {users.pager}
        </ManagementSection>
      )}
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {secret
                ? "Credencial gerada"
                : target === "new"
                  ? "Provisionar conta local"
                  : operation === "password"
                    ? "Definir nova senha"
                    : operation === "sessions"
                      ? "Revogar sessões"
                      : "Alterar acesso global"}
            </DialogTitle>
            <DialogDescription>
              {secret
                ? "Entregue pelo canal seguro. Esta credencial desaparece em até 60 segundos e não pode ser consultada novamente."
                : target === "new"
                  ? "Esta ação não aceita convites nem concede papel de programador."
                  : `${target?.displayName} — ${target?.emailNormalized}. Confirme a identidade antes de continuar.`}
            </DialogDescription>
          </DialogHeader>
          {secret ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="generated-secret">
                  Senha gerada, exibição única
                </FieldLabel>
                <Input
                  id="generated-secret"
                  readOnly
                  value={secret}
                  autoComplete="off"
                />
              </Field>
              <Button
                onClick={() =>
                  void navigator.clipboard
                    .writeText(secret)
                    .then(() => toast.success("Senha copiada."))
                }
              >
                <Copy data-icon="inline-start" />
                Copiar para entrega segura
              </Button>
              <Button variant="outline" onClick={close}>
                Descartar e fechar
              </Button>
            </FieldGroup>
          ) : (
            <>
              <form
                id="technical-form"
                noValidate
                onSubmit={save}
                onInputCapture={(event) => {
                  validation.clearField(event);
                  setError(undefined);
                }}
              >
                <FieldGroup>
                  {target === "new" && (
                    <>
                      <TextField
                        field="name"
                        label="Nome"
                        error={fields.name}
                        required
                        maxLength={100}
                      />
                      <TextField
                        field="email"
                        label="Email"
                        error={fields.email}
                        type="email"
                        required
                      />
                    </>
                  )}
                  {operation === "password" && (
                    <NewPasswordFields
                      name="newPassword"
                      label="Nova senha"
                      errors={fields.newPassword || fields.password}
                      confirmationErrors={fields.newPasswordConfirmation}
                      disabled={pending}
                    />
                  )}
                  <TextField
                    field="reason"
                    label="Motivo da operação"
                    error={fields.reason}
                    required
                    minLength={3}
                    maxLength={500}
                    description="Não escreva credenciais neste campo."
                  />
                  {(target === "new" || operation !== "password") && (
                    <TextField
                      field="reauthPassword"
                      label="Sua senha de programador"
                      error={fields.reauthPassword}
                      type="password"
                      autoComplete="current-password"
                      maxLength={128}
                      required
                    />
                  )}
                  {error && (unmappedError || !Object.keys(fields).length) && (
                    <Failure error={error} />
                  )}
                </FieldGroup>
              </form>
              <DialogFooter>
                <Button variant="outline" onClick={close}>
                  Cancelar
                </Button>
                <Button form="technical-form" disabled={pending}>
                  {pending ? <Busy /> : "Confirmar operação"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const auditActions: Record<string, string> = {
  "membership.account.created": "Usuário criado",
  "membership.password.changed": "Senha redefinida",
  "membership.account.status": "Acesso à conta alterado",
  "membership.account.deleted": "Conta excluída",
  "membership.updated": "Acesso atualizado",
  "security.account.provisioned": "Conta criada",
  "security.password.changed": "Senha redefinida",
  "security.sessions.revoked": "Sessões encerradas",
  "invite.created": "Convite enviado",
  "invite.resend": "Convite reenviado",
  "invite.revoke": "Convite revogado",
  "organization.updated": "Organização atualizada",
  "home.settings.updated": "Página pública atualizada",
  "catalog.link.created": "Link adicionado",
  "catalog.link.updated": "Link atualizado",
  "catalog.link.archive": "Link arquivado",
  "catalog.link.restore": "Link restaurado",
  "catalog.section.saved": "Categoria atualizada",
  "catalog.reordered": "Ordem do catálogo atualizada",
  "catalog.tag.created": "Tag criada",
  "catalog.tag.updated": "Tag atualizada",
  "catalog.tag.deleted": "Tag excluída",
  "organization.ownership.transferred": "Propriedade transferida",
};
function auditActionName(action: string) {
  return auditActions[action] || action;
}

export function AuditPage({ technical = false }: { technical?: boolean }) {
  const events = usePagedApi<{
    id: string;
    createdAt: string;
    action: string;
    entityType: string;
    entityId: string;
    reason: string;
  }>(
    ["audit", technical ? "technical" : "organization"],
    technical ? "/platform/security-events" : "/admin/audit-events",
  );
  return (
    <>
      <ManagementHeader
        title={technical ? "Eventos de segurança" : "Auditoria"}
        description="Acompanhe as alterações feitas na Mosaico."
      />
      {events.isPending ? (
        <Loading />
      ) : events.error ? (
        <Failure error={events.error} />
      ) : (
        <ManagementSection
          title="Histórico de atividades"
          description="Sem senhas ou conteúdo de links pessoais."
        >
          {!events.data?.data.length ? (
            <Blank
              title="Nenhuma operação registrada"
              description="As próximas alterações administrativas aparecerão aqui."
            />
          ) : (
            <ItemGroup aria-label="Atividades registradas">
              {events.data.data.map((event) => (
                <Item
                  key={event.id}
                  role="listitem"
                  variant="linktree"
                  size="linktree"
                >
                  <ItemMedia variant="linktree">
                    <ClipboardList aria-hidden="true" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{auditActionName(event.action)}</ItemTitle>
                    <ItemDescription>
                      <time dateTime={event.createdAt}>
                        {new Date(event.createdAt).toLocaleString("pt-BR")}
                      </time>
                    </ItemDescription>
                    {event.reason && (
                      <p className="management-reason">{event.reason}</p>
                    )}
                    <Collapsible>
                      <CollapsibleTrigger asChild>
                        <Button
                          variant="link"
                          size="sm"
                          aria-label={
                            "Detalhes de " + auditActionName(event.action)
                          }
                        >
                          <ChevronDown data-icon="inline-end" />
                          Ver detalhes
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <dl className="management-event-details">
                          <dt>Ação</dt>
                          <dd>{event.action}</dd>
                          <dt>Objeto</dt>
                          <dd>{event.entityType}</dd>
                          <dt>Identificador</dt>
                          <dd>{event.entityId}</dd>
                        </dl>
                      </CollapsibleContent>
                    </Collapsible>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          )}
          {events.pager}
        </ManagementSection>
      )}
    </>
  );
}

export function OrganizationPage({ profile }: { profile: Profile }) {
  const organization = useApi<any>(["organization"], "/organization");
  const members = useApi<{ data: Member[] }>(
    ["eligible"],
    "/admin/members?eligible=true",
  );
  const [draft, setDraft] = useState<any>();
  if (!draft && organization.data) setDraft(organization.data);
  const [transferVersion, setTransferVersion] = useState<number>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [transfer, setTransfer] = useState(false);
  const [target, setTarget] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    try {
      const saved = await api("/organization", "PATCH", {
        version: draft.version,
        name: data.get("name"),
        description: data.get("description"),
        supportContact: data.get("supportContact"),
      });
      await refreshData();
      setDraft(saved);
      toast.success("Organização atualizada.");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  if (!organization.data || !draft)
    return organization.error ? (
      <Failure error={organization.error} />
    ) : (
      <Loading />
    );
  return (
    <>
      <ManagementHeader
        title="Organização"
        description="Identidade e suporte da empresa."
      />
      <Card variant="plain">
        <CardHeader>
          <CardTitle>Informações da empresa</CardTitle>
          <CardDescription>
            Alterações globais são registradas na auditoria.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form id="organization-form" key={draft.version} onSubmit={save}>
            <FieldGroup>
              <TextField
                field="name"
                label="Nome da organização"
                defaultValue={draft.name}
                required
                maxLength={100}
              />
              <TextField
                field="description"
                label="Descrição"
                defaultValue={draft.description}
                maxLength={300}
              />
              <TextField
                field="supportContact"
                label="Canal de suporte"
                defaultValue={draft.supportContact}
                required
              />
              {error && (
                <>
                  <Failure error={error} />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDraft(organization.data);
                      setError(undefined);
                    }}
                  >
                    Descartar campos e carregar versão atual
                  </Button>
                </>
              )}
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter>
          <Button form="organization-form" disabled={pending}>
            {pending ? <Busy /> : "Salvar organização"}
          </Button>
        </CardFooter>
      </Card>
      <CorporateAppearance organization={organization.data} />
      {profile.role === "OWNER" && (
        <Card variant="plain" className="mt-10">
          <CardHeader>
            <CardTitle>Continuidade administrativa</CardTitle>
            <CardDescription>
              A propriedade pode ser transferida para outro administrador ativo.
              Você passa a administrador.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              variant="outline"
              onClick={() => {
                setTransferVersion(organization.data.version);
                setTransfer(true);
              }}
            >
              Transferir propriedade
            </Button>
          </CardFooter>
        </Card>
      )}
      <Dialog open={transfer} onOpenChange={setTransfer}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transferir propriedade</DialogTitle>
            <DialogDescription>
              A organização continuará com exatamente um proprietário ativo.
            </DialogDescription>
          </DialogHeader>
          <form
            id="transfer-form"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setPending(true);
              try {
                await api("/auth/reauthenticate", "POST", {
                  password: form.get("password"),
                });
                await api("/organization/transfer-ownership", "POST", {
                  targetMembershipId: target,
                  version: transferVersion,
                });
                await refreshData();
                setTransfer(false);
                toast.success("Propriedade transferida.");
              } catch (error) {
                toast.error((error as Error).message);
              } finally {
                setPending(false);
              }
            }}
          >
            <FieldGroup>
              <Choice
                label="Novo proprietário"
                value={target}
                options={
                  members.data?.data
                    .filter(
                      (member) =>
                        member.role === "ADMIN" && member.status === "ACTIVE",
                    )
                    .map((member) => ({
                      value: member.id,
                      label: member.user.displayName,
                    })) || []
                }
                onChange={setTarget}
              />
              <TextField
                field="password"
                label="Sua senha atual"
                type="password"
                autoComplete="current-password"
                required
              />
            </FieldGroup>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransfer(false)}>
              Cancelar
            </Button>
            <Button form="transfer-form" disabled={pending || !target}>
              Confirmar transferência
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SecurityPage() {
  const policy = useApi<{ version: number; content: string }>(
    ["technical-policy"],
    "/platform/cookie-policy",
  );
  const [draft, setDraft] = useState<{ version: number; content: string }>();
  if (!draft && policy.data) setDraft(policy.data);
  const [material, setMaterial] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <AuditPage technical />
      <Card variant="plain" className="mt-10">
        <CardHeader>
          <CardTitle>Política de cookies</CardTitle>
          <CardDescription>
            Uma mudança material solicita nova ciência. O MVP utiliza somente
            cookies necessários.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id="policy-form"
            key={draft?.version}
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setPending(true);
              try {
                await api("/auth/reauthenticate", "POST", {
                  password: form.get("password"),
                });
                await api("/platform/cookie-policy", "PUT", {
                  version: draft?.version,
                  content: form.get("content"),
                  material,
                });
                await refreshData();
                setDraft(await api("/platform/cookie-policy"));
                toast.success("Política publicada.");
              } catch (error) {
                toast.error((error as Error).message);
              } finally {
                setPending(false);
              }
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="content">Texto da política</FieldLabel>
                <Textarea
                  id="content"
                  key={draft?.version}
                  name="content"
                  defaultValue={draft?.content}
                  required
                  minLength={10}
                  maxLength={10000}
                />
              </Field>
              <Field orientation="horizontal">
                <Switch
                  id="material"
                  checked={material}
                  onCheckedChange={setMaterial}
                />
                <FieldLabel htmlFor="material">
                  Alteração material de finalidade
                </FieldLabel>
              </Field>
              <TextField
                field="password"
                label="Sua senha de programador"
                type="password"
                autoComplete="current-password"
                required
              />
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDraft(policy.data)}
          >
            Descartar e carregar versão atual
          </Button>
          <Button form="policy-form" disabled={pending || !draft}>
            <ShieldCheck data-icon="inline-start" />
            {pending ? "Publicando" : "Publicar política"}
          </Button>
        </CardFooter>
      </Card>
    </>
  );
}
