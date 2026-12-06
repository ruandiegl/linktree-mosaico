import { writeFileSync } from "node:fs";
import { z } from "zod";
import {
  memberPasswordSchema,
  memberProvisionSchema,
  memberAccountStatusSchema,
  memberAccountDeleteSchema,
  selfPasswordSchema,
  passwordSchema,
} from "../server/account-inputs.js";
import {
  linkSchema,
  themeSchema,
  themePatchSchema,
  stylePatchSchema,
  id,
  version,
  homePatchSchema,
} from "../server/rules.js";
const schemas: Record<string, z.ZodType> = {
  SelfPassword: selfPasswordSchema,
  MemberProvision: memberProvisionSchema,
  MemberPassword: memberPasswordSchema,
  MemberAccountStatus: memberAccountStatusSchema,
  MemberAccountDelete: memberAccountDeleteSchema,
  PublicHomePatch: homePatchSchema,
  ProfilePatch: z.object({ version, name: z.string().trim().min(1).max(100) }),
  LinkInput: linkSchema,
  Theme: themeSchema,
  ThemePatch: themePatchSchema,
  Login: z.object({
    email: z.email(),
    password: z.string().min(1).max(128),
    context: z.enum(["PORTAL", "PLATFORM"]).default("PORTAL"),
  }),
  Reauthenticate: z.object({ password: z.string().min(1).max(128) }),
  Invite: z.object({ email: z.email(), role: z.enum(["MEMBER", "EDITOR"]) }),
  AcceptInvite: z.object({
    token: z.string().min(20),
    name: z.string().min(1).max(100),
    password: z.string().max(128).optional(),
  }),
  Version: z.object({ version }),
  AddItem: z.object({
    catalogLinkId: id.optional(),
    personalLinkId: id.optional(),
    dashboardSectionId: id.optional(),
    favorite: z.boolean().optional(),
  }),
  ItemPatch: z.object({
    version,
    favorite: z.boolean().optional(),
    labelOverride: z.string().max(100).nullable().optional(),
    styleOverrides: stylePatchSchema.optional(),
    personalLink: linkSchema.extend({ version }).optional(),
  }),
  DashboardPatch: z.object({
    version,
    mode: z.enum(["light", "dark", "system"]).optional(),
    layout: z.enum(["grid", "list"]).optional(),
    density: z.enum(["comfortable", "compact"]).optional(),
    themeOverrides: themePatchSchema.optional(),
  }),
  DashboardOrder: z.object({
    version,
    sections: z.array(z.object({ id, itemIds: z.array(id) })).max(30),
  }),
  HomeOrder: z.object({
    version,
    sections: z
      .array(z.object({ id, itemIds: z.array(id).max(2500) }))
      .max(300),
  }),
  HomeItemPatch: z.object({
    version,
    favorite: z.boolean().optional(),
    hidden: z.boolean().optional(),
    labelOverride: z.string().trim().max(100).nullable().optional(),
    styleOverrides: stylePatchSchema.optional(),
  }),
  RestoreHomeItem: z.object({
    version,
    catalogLinkId: id.optional(),
    personalLinkId: id.optional(),
    dashboardSectionId: id.optional(),
  }),
  CatalogOrder: z.object({
    version,
    sectionIds: z.array(id),
    linkIds: z.array(id),
  }),
  Section: z.object({
    version: version.optional(),
    name: z.string().min(1).max(60),
    description: z.string().max(300).optional(),
    collapsed: z.boolean().optional(),
    color: z
      .string()
      .regex(/^#[a-f\d]{6}$/i)
      .optional(),
  }),
  Tag: z.object({ name: z.string().min(1).max(30) }),
  Transfer: z.object({ version, targetMembershipId: id }),
  Reset: z.object({ version, scope: z.enum(["STYLE", "ORDER", "ALL"]) }),
  MemberPatch: z.object({
    version,
    role: z.enum(["MEMBER", "EDITOR", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    replacementMembershipId: id.optional(),
  }),
  Provision: z.object({
    email: z.email(),
    name: z.string().min(1).max(100),
    password: passwordSchema.optional(),
    reason: z.string().min(3).max(500),
  }),
  Password: z.object({
    confirmedTargetId: id,
    password: passwordSchema.optional(),
    reason: z.string().min(3).max(500),
  }),
  Status: z.object({
    status: z.enum(["ACTIVE", "DISABLED"]),
    reason: z.string().min(3).max(500),
    replacementMembershipId: id.optional(),
  }),
  Reason: z.object({ reason: z.string().min(3).max(500) }),
  CookieChoice: z.object({
    policyVersion: z.number().int(),
    action: z.enum(["ACKNOWLEDGED", "ACCEPTED", "REJECTED", "WITHDRAWN"]),
    analytics: z.boolean().default(false),
  }),
  Policy: z.object({
    version,
    content: z.string().min(10).max(10000),
    material: z.boolean(),
  }),
  OrganizationPatch: z.object({
    version,
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(300).optional(),
    supportContact: z.string().min(1).max(500).optional(),
    theme: themeSchema.optional(),
    allowedEmailDomains: z.array(z.string()).max(100).optional(),
    allowedInternalTargets: z.array(z.url()).max(100).optional(),
  }),
  RemoveGroup: z.object({ version, targetSectionId: id }),
  Error: z.object({
    error: z.object({
      code: z.string(),
      message: z.string(),
      requestId: z.string().optional(),
      fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
    }),
  }),
};
const paths: Record<string, any> = {};
function route(
  method: string,
  path: string,
  summary: string,
  body?: string,
  access = "PORTAL",
  created = false,
) {
  const operation: any = {
    summary,
    tags: [access],
    security: access === "PUBLIC" ? [] : [{ accessCookie: [] }],
    "x-access-context": access,
    parameters: [
      ...Array.from(path.matchAll(/\{(\w+)\}/g), (match) => ({
        name: match[1],
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      })),
      ...(method !== "get"
        ? [
            {
              name: "Origin",
              in: "header",
              required: true,
              schema: { type: "string" },
              description: "Deve ser exatamente APP_ORIGIN.",
            },
            {
              name: "X-CSRF-Token",
              in: "header",
              required: true,
              schema: { type: "string" },
              description:
                "Obtenha em GET /auth/csrf usando os mesmos cookies.",
            },
          ]
        : []),
    ],
    responses: {
      [created ? "201" : "200"]: {
        description:
          "Sucesso. Listas paginadas usam {data,total,nextCursor}; grupos/tags retornam arrays.",
      },
      "400": {
        description: "Validação",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      "401": { description: "Sessão inválida ou credenciais rejeitadas" },
      "403": {
        description: "Papel, contexto, CSRF ou reautenticação insuficiente",
      },
      "404": { description: "Registro inexistente no escopo autorizado" },
      "409": {
        description: "Versão antiga, referência em uso ou disputa de renovação",
      },
      "413": { description: "Tamanho excedido" },
      "429": { description: "Limite de tentativas" },
    },
  };
  if (body)
    operation.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: `#/components/schemas/${body}` },
        },
      },
    };
  if (method === "get" && /links$|members$|users$|invites$|events$/.test(path))
    operation.parameters.push(
      ...[
        "q",
        "cursor",
        "tagIds",
        "sectionId",
        "featured",
        "status",
        "since",
        "homepage",
        "until",
        "limit",
      ].map((name) => ({
        name,
        in: "query",
        required: false,
        schema: { type: "string" },
        description:
          name === "limit"
            ? "Entre 1 e 100."
            : name === "tagIds"
              ? "IDs separados por vírgula; combinação AND."
              : "Aplicável conforme o contexto da lista.",
      })),
    );
  paths[path] = { ...paths[path], [method]: operation };
}
for (const path of [
  "/health/live",
  "/health/ready",
  "/auth/csrf",
  "/public/access-help",
  "/public/cookie-policy",
])
  route("get", path, "Consultar informação pública", undefined, "PUBLIC");
route(
  "get",
  "/admin/home",
  "Consultar cabeçalho e redes da página pública; exige editor da organização da implantação",
);
route(
  "patch",
  "/admin/home",
  "Editar a página pública com controle de versão; exige editor da organização da implantação",
  "PublicHomePatch",
);
route("post", "/auth/login", "Entrar com credencial local", "Login", "PUBLIC");
route(
  "post",
  "/auth/refresh",
  "Rotacionar refresh; disputa recente retorna 409",
  undefined,
  "PUBLIC",
);
route(
  "post",
  "/auth/logout",
  "Revogar sessão e limpar cookies",
  undefined,
  "PUBLIC",
);
route("get", "/auth/me", "Consultar perfil da sessão");
route(
  "patch",
  "/me/profile",
  "Alterar nome próprio com controle de versão",
  "ProfilePatch",
);
route(
  "post",
  "/auth/reauthenticate",
  "Reautenticar por cinco minutos",
  "Reauthenticate",
);
route("get", "/me/sessions", "Listar sessões próprias");
route(
  "post",
  "/me/password",
  "Trocar a própria senha no portal e encerrar todos os acessos; exige senha atual e confirmação da nova senha",
  "SelfPassword",
);
route("delete", "/me/sessions/{id}", "Encerrar sessão própria");
route("post", "/me/sessions/revoke-others", "Encerrar demais sessões");
route(
  "get",
  "/invites/inspect",
  "Inspecionar convite; envie X-Invite-Token no header",
  undefined,
  "PUBLIC",
);
route(
  "post",
  "/invites/accept",
  "Aceitar com credencial previamente provisionada",
  "AcceptInvite",
  "PUBLIC",
);
route(
  "get",
  "/cookie-preferences",
  "Ler recibo e versão atuais",
  undefined,
  "PUBLIC",
);
route(
  "post",
  "/cookie-preferences",
  "Registrar ciência, recusa ou retirada",
  "CookieChoice",
  "PUBLIC",
);
route("get", "/organization", "Consultar organização da sessão");
route(
  "patch",
  "/organization",
  "Alterar identidade e regras; ADMIN ou OWNER",
  "OrganizationPatch",
);
route(
  "post",
  "/organization/transfer-ownership",
  "Transferir a ADMIN ativo; OWNER reautenticado",
  "Transfer",
);
for (const prefix of ["/catalog", "/admin/catalog", "/me"]) {
  const personal = prefix === "/me",
    admin = prefix === "/admin/catalog";
  route(
    "get",
    `${prefix}/links`,
    "Buscar todos os links autorizados antes de paginar",
  );
  route("get", `${prefix}/tags`, "Listar tags do contexto");
  if (!personal)
    route("get", `${prefix}/sections`, "Consultar grupos oficiais");
  if (personal || admin) {
    route(
      "post",
      `${prefix}/links`,
      "Criar link; oficial exige EDITOR ou superior",
      "LinkInput",
      "PORTAL",
      true,
    );
    route(
      "patch",
      `${prefix}/links/{id}`,
      "Atualizar link com versão",
      "LinkInput",
    );
    for (const action of ["archive", "restore"])
      route(
        "post",
        `${prefix}/links/{id}/${action}`,
        `${action} preservando referências`,
        "Version",
      );
    route(
      "post",
      `${prefix}/tags`,
      "Criar tag no contexto",
      "Tag",
      "PORTAL",
      true,
    );
    route("patch", `${prefix}/tags/{id}`, "Renomear tag", "Tag");
    route("delete", `${prefix}/tags/{id}`, "Excluir tag sem excluir links");
  }
}
route(
  "get",
  "/admin/catalog/responsibles",
  "Listar responsáveis ativos; EDITOR ou superior",
);
route(
  "get",
  "/admin/catalog/order",
  "Consultar versão e ordem completa, incluindo arquivados",
);
route(
  "put",
  "/admin/catalog/order",
  "Substituir ordem completa atomicamente",
  "CatalogOrder",
);
route("post", "/admin/catalog/sections", "Criar grupo oficial", "Section");
route(
  "patch",
  "/admin/catalog/sections/{id}",
  "Editar grupo oficial",
  "Section",
);
route(
  "post",
  "/admin/catalog/sections/{id}/archive",
  "Arquivar e realocar para grupo ativo",
  "RemoveGroup",
);
route(
  "post",
  "/admin/catalog/sections/{id}/restore",
  "Restaurar grupo oficial",
  "Version",
);
route(
  "get",
  "/me/dashboard",
  "Consultar painel ativo e ordem com posições arquivadas",
);
route(
  "get",
  "/me/home",
  "Consultar página única; leitura sem efeitos, ordem canônica e preferências pessoais",
);
route(
  "get",
  "/me/home/saved",
  "Listar links permitidos ausentes da página, inclusive ocultados",
);
route(
  "post",
  "/me/home/items",
  "Reincluir link salvo ou oculto sem duplicar",
  "RestoreHomeItem",
  "PORTAL",
  true,
);
route(
  "patch",
  "/me/home/items/{id}",
  "Personalizar favorito, rótulo, estilo ou ocultação pelo ID canônico",
  "HomeItemPatch",
);
route(
  "delete",
  "/me/home/items/{id}",
  "Ocultar pessoalmente sem apagar o link original",
  "Version",
);
route(
  "put",
  "/me/home/order",
  "Substituir a ordem completa da página única, preservando referências inativas",
  "HomeOrder",
);
route(
  "patch",
  "/me/home/sections/{id}",
  "Renomear categoria só para a própria conta",
  "Section",
);
route(
  "delete",
  "/me/home/sections/{id}",
  "Remover categoria pessoal e realocar links",
  "RemoveGroup",
);
route(
  "patch",
  "/me/dashboard",
  "Salvar preferências; null remove override",
  "DashboardPatch",
);
route(
  "post",
  "/me/dashboard/items",
  "Incluir referência de forma idempotente",
  "AddItem",
  "PORTAL",
  true,
);
route(
  "patch",
  "/me/dashboard/items/{id}",
  "Editar estilo, rótulo ou favorito",
  "ItemPatch",
);
route(
  "delete",
  "/me/dashboard/items/{id}",
  "Remover inclusão preservando link",
  "Version",
);
route(
  "post",
  "/me/dashboard/sections",
  "Criar grupo pessoal",
  "Section",
  "PORTAL",
  true,
);
route(
  "patch",
  "/me/dashboard/sections/{id}",
  "Editar grupo pessoal",
  "Section",
);
route(
  "delete",
  "/me/dashboard/sections/{id}",
  "Remover grupo realocando inclusões",
  "RemoveGroup",
);
route(
  "put",
  "/me/dashboard/order",
  "Substituir ordem completa atomicamente",
  "DashboardOrder",
);
route(
  "post",
  "/me/dashboard/reset",
  "Restaurar escopo preservando links e favoritos",
  "Reset",
);
for (const path of ["/admin/members", "/admin/invites", "/admin/audit-events"])
  route("get", path, "Listar registros da empresa; ADMIN ou OWNER");
route(
  "post",
  "/admin/members",
  "Criar conta ativa e espaço próprio; ADMIN ou OWNER, reautenticação e motivo",
  "MemberProvision",
  "PORTAL",
  true,
);
route(
  "post",
  "/admin/members/{id}/password",
  "Redefinir senha de uma pessoa da organização; ADMIN ou OWNER autenticado, confirmação do usuário e revogação de sessões; sem reautenticação",
  "MemberPassword",
);
route(
  "patch",
  "/admin/members/{id}",
  "Gerenciar papel e suspensão; proteção de proprietário",
  "MemberPatch",
);
route(
  "patch",
  "/admin/members/{id}/account-status",
  "Desativar ou reativar conta da organização; ADMIN ou OWNER, confirmação, versão, motivo, transferência de links oficiais e revogação de sessões",
  "MemberAccountStatus",
);
route(
  "delete",
  "/admin/members/{id}/account",
  "Excluir definitivamente conta e espaço pessoal; ADMIN ou OWNER, confirmação do email, versão, motivo e preservação dos links oficiais",
  "MemberAccountDelete",
);
route(
  "post",
  "/admin/invites",
  "Convidar membro ou editor; outbox criptografada",
  "Invite",
  "PORTAL",
  true,
);
for (const action of ["resend", "revoke"])
  route(
    "post",
    `/admin/invites/{id}/${action}`,
    `${action} convite com versão`,
    "Version",
  );
for (const path of [
  "/platform/users",
  "/platform/security-events",
  "/platform/cookie-policy",
])
  route(
    "get",
    path,
    "Consultar gestão técnica; DEVELOPER_ADMIN",
    undefined,
    "PLATFORM",
  );
route(
  "post",
  "/platform/users",
  "Provisionar credencial; exige reautenticação",
  "Provision",
  "PLATFORM",
  true,
);
route(
  "post",
  "/platform/users/{id}/password",
  "Definir senha, confirmar alvo e revogar sessões; programador autenticado, sem reautenticação",
  "Password",
  "PLATFORM",
);
route(
  "patch",
  "/platform/users/{id}/status",
  "Gerenciar acesso global e revogar sessões",
  "Status",
  "PLATFORM",
);
route(
  "post",
  "/platform/users/{id}/revoke-sessions",
  "Revogar sessões do alvo",
  "Reason",
  "PLATFORM",
);
route(
  "put",
  "/platform/cookie-policy",
  "Publicar política com versão e reautenticação",
  "Policy",
  "PLATFORM",
);
route(
  "post",
  "/assets",
  "Enviar imagem privada decodificada e reencodificada",
  undefined,
  "PORTAL",
  true,
);
paths["/assets"].post.requestBody = {
  required: true,
  content: {
    "multipart/form-data": {
      schema: {
        type: "object",
        required: ["file", "purpose"],
        properties: {
          file: { type: "string", format: "binary" },
          purpose: {
            type: "string",
            enum: [
              "PERSONAL_ICON",
              "PERSONAL_BACKGROUND",
              "CORPORATE_ICON",
              "CORPORATE_BACKGROUND",
              "CORPORATE_LOGO",
            ],
          },
        },
      },
    },
  },
};
route("get", "/assets/{id}", "Ler imagem autorizada; nunca pública");
route(
  "delete",
  "/assets/{id}",
  "Remover imagem sem referências e enfileirar remoção física",
);
route(
  "get",
  "/public/home",
  "Marca e links explicitamente públicos da organização da implantação",
  undefined,
  "PUBLIC",
);
route(
  "get",
  "/organization/home",
  "Links selecionados da própria organização, incluindo internos",
);
route(
  "get",
  "/public/assets/{id}",
  "Imagem corporativa atualmente autorizada na página pública",
  undefined,
  "PUBLIC",
);
const output = {
  openapi: "3.1.0",
  info: {
    title: "Mosaico Links API",
    version: "1.1.0",
    description:
      "MVP do PRD 1.1. Sem endpoints de cadastro público ou troca de senha própria. Mutações exigem Origin e CSRF. JWT de acesso em cookie HttpOnly Secure; renovação usa cookie separado. Motivos de auditoria nunca devem conter credenciais. Precedência: identidade oficial → tema pessoal → estilo da inclusão. Regras de escopo, contraste, URL, XOR e permissão também são validadas transacionalmente no serviço.",
  },
  servers: [{ url: "/api/v1" }],
  paths,
  components: {
    securitySchemes: {
      accessCookie: { type: "apiKey", in: "cookie", name: "__Host-access" },
    },
    schemas: Object.fromEntries(
      Object.entries(schemas).map(([name, schema]) => [
        name,
        z.toJSONSchema(schema, { target: "draft-2020-12" }),
      ]),
    ),
  },
};
writeFileSync("docs/openapi.json", JSON.stringify(output, null, 2) + "\n");
console.log(`OpenAPI gerado: ${Object.keys(paths).length} rotas.`);
