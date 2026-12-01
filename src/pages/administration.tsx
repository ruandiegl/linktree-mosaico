import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Plus,
  ShieldCheck,
  Search,
  Copy,
  UserPlus,
  KeyRound,
  RefreshCw,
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
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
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
import { api, useApi, refreshData } from "@/lib/api";
import type { Profile, Role } from "@/lib/types";
import { usePagedApi } from "@/lib/pagination";
import { CorporateAppearance } from "@/components/corporate-appearance";
import { MemberCredentialsDialog } from "@/components/member-credentials-dialog";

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
      <div className="page-heading">
        <div>
          <h1>Pessoas e acessos</h1>
          <p className="mt-3 text-muted-foreground">
            Cada pessoa com seu acesso. Cada espaço com sua privacidade.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
            <UserPlus data-icon="inline-start" />
            Convidar pessoa
          </Button>
        </div>
      </div>
      {members.isPending ? (
        <Loading />
      ) : members.error ? (
        <Failure error={members.error} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Quem faz parte da equipe</CardTitle>
            <CardDescription>
              Os papéis controlam o catálogo e a administração da empresa.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pessoa</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Acesso</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.data?.data.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <p>{member.user.displayName}</p>
                      <p className="text-sm text-muted-foreground">
                        {member.user.emailNormalized}
                      </p>
                    </TableCell>
                    <TableCell>{roleName[member.role]}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          member.status === "ACTIVE" ? "secondary" : "outline"
                        }
                      >
                        {statusLabel[member.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            member.role === "OWNER" ||
                            member.id === profile.membershipId ||
                            (profile.role !== "OWNER" &&
                              member.role === "ADMIN")
                          }
                          onClick={() => {
                            setTarget(member);
                            setMemberRole(member.role);
                            setMemberStatus(member.status);
                            setError(undefined);
                          }}
                        >
                          Gerenciar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!member.canResetPassword}
                          title={member.passwordResetUnavailableReason}
                          onClick={() => setCredentialsTarget(member)}
                        >
                          <KeyRound data-icon="inline-start" />
                          Redefinir senha
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {members.pager}
          </CardContent>
        </Card>
      )}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Convites enviados</CardTitle>
          <CardDescription>
            A credencial inicial é provisionada pela equipe técnica.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!invites.data?.data.length ? (
            <Blank
              title="Sem convites pendentes"
              description="Convide uma pessoa para começar o acesso dela à empresa."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites.data?.data.map((invite) => (
                    <TableRow key={invite.id}>
                      <TableCell>{invite.emailNormalized}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {statusLabel[invite.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}
                      </TableCell>
                      <TableCell className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={pending || invite.status === "ACCEPTED"}
                          onClick={() =>
                            void run(
                              () =>
                                api(
                                  `/admin/invites/${invite.id}/resend`,
                                  "POST",
                                  { version: invite.version },
                                ),
                              "Novo convite preparado.",
                            )
                          }
                        >
                          <RefreshCw data-icon="inline-start" />
                          Reenviar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending || invite.status !== "PENDING"}
                          onClick={() =>
                            void run(
                              () =>
                                api(
                                  `/admin/invites/${invite.id}/revoke`,
                                  "POST",
                                  { version: invite.version },
                                ),
                              "Convite revogado.",
                            )
                          }
                        >
                          Revogar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {invites.pager}
            </>
          )}
        </CardContent>
      </Card>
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
    </>
  );
}

export function TechnicalPage() {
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
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(undefined), 60000);
    return () => clearTimeout(timer);
  }, [secret]);
  function close() {
    setTarget(undefined);
    setSecret(undefined);
    setError(undefined);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    try {
      await api("/auth/reauthenticate", "POST", {
        password: form.get("reauthPassword"),
      });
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
      <div className="page-heading">
        <div>
          <p className="greeting">Área exclusiva da equipe técnica</p>
          <h1>Contas e credenciais</h1>
          <p className="text-muted-foreground">
            Provisionamento e segurança, sem acesso aos painéis pessoais.
          </p>
        </div>
        <Button
          onClick={() => {
            setTarget("new");
            setOperation("password");
            setError(undefined);
          }}
        >
          <Plus data-icon="inline-start" />
          Provisionar conta
        </Button>
      </div>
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
        <Card>
          <CardHeader>
            <CardTitle>Contas locais</CardTitle>
            <CardDescription>
              Definições e trocas de senha exigem confirmação da identidade e
              reautenticação.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Conta</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Ações técnicas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.data?.data.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <p>{user.displayName}</p>
                      <p className="text-sm text-muted-foreground">
                        {user.emailNormalized}
                      </p>
                      {user.platformRole === "DEVELOPER_ADMIN" && (
                        <Badge variant="outline">Programador</Badge>
                      )}
                    </TableCell>
                    <TableCell>{statusLabel[user.status]}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTarget(user);
                            setOperation("password");
                            setError(undefined);
                          }}
                        >
                          <KeyRound data-icon="inline-start" />
                          Trocar senha
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setTarget(user);
                            setOperation("sessions");
                            setError(undefined);
                          }}
                        >
                          Revogar sessões
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setTarget(user);
                            setOperation("status");
                            setError(undefined);
                          }}
                        >
                          {user.status === "DISABLED"
                            ? "Reativar"
                            : "Suspender"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {users.pager}
          </CardContent>
        </Card>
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
              <form id="technical-form" onSubmit={save}>
                <FieldGroup>
                  {target === "new" && (
                    <>
                      <TextField
                        field="name"
                        label="Nome"
                        required
                        maxLength={100}
                      />
                      <TextField
                        field="email"
                        label="Email"
                        type="email"
                        required
                      />
                    </>
                  )}
                  {operation === "password" && (
                    <TextField
                      field="newPassword"
                      label="Nova senha, ou deixe em branco para gerar"
                      type="password"
                      minLength={15}
                      maxLength={128}
                      autoComplete="new-password"
                      description="Entre 15 e 128 caracteres. A senha atual nunca é exibida."
                    />
                  )}
                  <TextField
                    field="reason"
                    label="Motivo da operação"
                    required
                    minLength={3}
                    maxLength={500}
                    description="Não escreva credenciais neste campo."
                  />
                  <TextField
                    field="reauthPassword"
                    label="Sua senha de programador"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                  {error && <Failure error={error} />}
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
      <div className="page-heading">
        <div>
          <h1>
            {technical ? "Eventos de segurança" : "Auditoria administrativa"}
          </h1>
          <p className="mt-3 text-muted-foreground">
            Histórico de operações, sem senhas ou conteúdo de links pessoais.
          </p>
        </div>
      </div>
      {events.isPending ? (
        <Loading />
      ) : events.error ? (
        <Failure error={events.error} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Operações registradas</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Objeto</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.data?.data.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      {new Date(event.createdAt).toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell>{event.action}</TableCell>
                    <TableCell>
                      {event.entityType}
                      <span className="block text-xs text-muted-foreground">
                        {event.entityId.slice(0, 8)}
                      </span>
                    </TableCell>
                    <TableCell>{event.reason || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {events.pager}
            {!events.data?.data.length && (
              <Blank
                title="Nenhuma operação registrada"
                description="As próximas alterações administrativas aparecerão aqui."
              />
            )}
          </CardContent>
        </Card>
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
        allowedEmailDomains: String(data.get("domains"))
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        allowedInternalTargets: String(data.get("targets"))
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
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
      <div className="page-heading">
        <div>
          <h1>Organização</h1>
          <p className="mt-3 text-muted-foreground">
            Identidade, regras de acesso e suporte da empresa.
          </p>
        </div>
      </div>
      <Card>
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
              <TextField
                field="domains"
                label="Domínios autorizados para convite"
                defaultValue={draft.allowedEmailDomains.join(", ")}
                description="Separe por vírgula. Em branco permite convites para qualquer domínio."
              />
              <Field>
                <FieldLabel htmlFor="targets">
                  Exceções internas de destinos
                </FieldLabel>
                <Textarea
                  id="targets"
                  name="targets"
                  defaultValue={draft.allowedInternalTargets.join("\n")}
                  placeholder="http://intranet:8080"
                />
              </Field>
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
        <Card className="mt-6">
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
      <Card className="mt-6">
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
