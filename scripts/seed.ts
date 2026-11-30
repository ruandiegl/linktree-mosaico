import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import argon2 from "argon2";
import { db, transaction, production } from "../server/config.js";
if (production)
  throw new Error(
    "O seed demonstrativo não pode rodar em produção. Use o bootstrap operacional.",
  );
mkdirSync(".local", { recursive: true });
const stored = existsSync(".local/access.json")
  ? JSON.parse(readFileSync(".local/access.json", "utf8"))
  : null;
if (await db.organization.findFirst()) {
  console.log("Seed já aplicado. Os dados existentes foram preservados.");
  await db.$disconnect();
  process.exit(0);
}
const users = stored || [
  {
    name: "Ruan",
    email: "ruan@mosaico.local",
    password: randomBytes(18).toString("base64url"),
    role: "OWNER",
    technical: true,
  },
  {
    name: "Ana",
    email: "ana@mosaico.local",
    password: randomBytes(18).toString("base64url"),
    role: "MEMBER",
    technical: false,
  },
  {
    name: "Lívia",
    email: "livia@mosaico.local",
    password: randomBytes(18).toString("base64url"),
    role: "EDITOR",
    technical: false,
  },
];
const foreign = {
  email: "externo@outra.local",
  password: randomBytes(24).toString("base64url"),
};
await transaction(async (tx) => {
  const org = await tx.organization.create({
    data: {
      name: "Mosaico Labs",
      slug: "mosaico-labs",
      description: "Conectando pessoas, ferramentas e boas ideias.",
      supportContact:
        "Entre em contato com a equipe de tecnologia da Mosaico Labs.",
    },
  });
  const sections = [];
  for (const [position, name] of [
    "Geral",
    "Comunicação",
    "Produtividade",
    "Pessoas e cultura",
    "Conhecimento",
  ].entries())
    sections.push(
      await tx.catalogSection.create({
        data: {
          organizationId: org.id,
          name,
          position,
          isDefault: position === 0,
        },
      }),
    );
  let owner = "";
  const dashboards = [];
  for (const input of users) {
    const user = await tx.user.create({
      data: {
        emailNormalized: input.email,
        displayName: input.name,
        passwordHash: await argon2.hash(input.password),
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        platformRole: input.technical ? "DEVELOPER_ADMIN" : "USER",
      },
    });
    const member = await tx.membership.create({
      data: { organizationId: org.id, userId: user.id, role: input.role },
    });
    if (input.role === "OWNER") owner = member.id;
    const dashboard = await tx.dashboard.create({
      data: {
        membershipId: member.id,
        sections: {
          create: [
            { name: "Geral", position: 0, isDefault: true },
            { name: "Meu dia a dia", position: 1 },
            { name: "Para explorar", position: 2 },
          ],
        },
      },
      include: { sections: { orderBy: { position: "asc" } } },
    });
    dashboards.push(dashboard);
  }
  const examples = [
    [
      "Webmail",
      "Sua caixa de entrada, calendário e contatos.",
      "https://outlook.office.com",
      "Mail",
      1,
      "#e7eefc",
    ],
    [
      "Trello",
      "Projetos organizados. Ideias em movimento.",
      "https://trello.com",
      "Kanban",
      2,
      "#e3f1fc",
    ],
    [
      "Google Drive",
      "Arquivos, apresentações e trabalho em equipe.",
      "https://drive.google.com",
      "HardDrive",
      2,
      "#e6f3df",
    ],
    [
      "Microsoft Teams",
      "Uma conversa aproxima a próxima ideia.",
      "https://teams.microsoft.com",
      "MessagesSquare",
      1,
      "#eeebfa",
    ],
    [
      "Portal de RH",
      "Pessoas, benefícios e documentos.",
      "https://www.gov.br/trabalho-e-emprego",
      "HeartHandshake",
      3,
      "#f9ece3",
    ],
    [
      "Documentação",
      "Tudo o que vale compartilhar e aprender.",
      "https://www.notion.so",
      "BookOpen",
      4,
      "#f2eede",
    ],
    [
      "GitHub",
      "Código, colaboração e próximos passos.",
      "https://github.com",
      "Github",
      2,
      "#e9edf0",
    ],
    [
      "Figma",
      "Um lugar para desenhar o que vem a seguir.",
      "https://www.figma.com",
      "Figma",
      2,
      "#f9e5ee",
    ],
    [
      "Site institucional",
      "Conheça o que estamos construindo.",
      "https://example.com",
      "Globe",
      0,
      "#def0e8",
    ],
    [
      "Calendário",
      "Encontre espaço para o que importa.",
      "https://calendar.google.com",
      "CalendarDays",
      1,
      "#faefda",
    ],
    [
      "Central de suporte",
      "Encontre ajuda para seguir em frente.",
      "https://support.microsoft.com",
      "LifeBuoy",
      0,
      "#e3eff1",
    ],
    [
      "Aprendizado",
      "Conhecimento para abrir novos caminhos.",
      "https://balta.io",
      "GraduationCap",
      4,
      "#eee8fb",
    ],
  ] as const;
  for (const [
    position,
    [title, description, url, icon, group, background],
  ] of examples.entries()) {
    const link = await tx.catalogLink.create({
      data: {
        organizationId: org.id,
        sectionId: sections[group].id,
        title,
        description,
        url,
        normalizedUrl: url,
        icon,
        style: { background, color: "#183c30" },
        position,
        featured: position < 3,
        seedOnboarding: position < 6,
        responsibleMembershipId: owner,
        createdById:
          users[0].id ||
          (await tx.membership.findUniqueOrThrow({ where: { id: owner } }))
            .userId,
      },
    });
    if (position < 6)
      for (const dash of dashboards)
        await tx.dashboardItem.create({
          data: {
            dashboardId: dash.id,
            dashboardSectionId: dash.sections[1].id,
            catalogLinkId: link.id,
            favorite: position < 3,
            position,
          },
        });
  }
  if (process.env.SEED_TEST_ORGANIZATION === "1") {
    const organization = await tx.organization.create({
      data: { name: "Outra empresa de teste", slug: "outra-empresa" },
    });
    const user = await tx.user.create({
      data: {
        emailNormalized: foreign.email,
        displayName: "Pessoa de outra organização",
        passwordHash: await argon2.hash(foreign.password),
        status: "ACTIVE",
      },
    });
    const membership = await tx.membership.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        role: "OWNER",
        dashboard: {
          create: {
            sections: {
              create: { name: "Geral", position: 0, isDefault: true },
            },
          },
        },
      },
    });
    const section = await tx.catalogSection.create({
      data: {
        organizationId: organization.id,
        name: "Geral",
        position: 0,
        isDefault: true,
      },
    });
    await tx.catalogLink.create({
      data: {
        organizationId: organization.id,
        sectionId: section.id,
        title: "Recurso da outra empresa",
        url: "https://example.com/externo",
        normalizedUrl: "https://example.com/externo",
        responsibleMembershipId: membership.id,
        createdById: user.id,
      },
    });
  }
});
if (process.env.TEST_FIXTURE_FILE)
  writeFileSync(process.env.TEST_FIXTURE_FILE, JSON.stringify({ foreign }), {
    mode: 0o600,
  });
writeFileSync(".local/access.json", JSON.stringify(users, null, 2), {
  mode: 0o600,
});
writeFileSync(
  ".local/acesso.txt",
  users
    .map(
      (user: {
        name: string;
        email: string;
        password: string;
        technical: boolean;
      }) =>
        `${user.name}${user.technical ? " (proprietário e programador)" : ""}\nEmail: ${user.email}\nSenha: ${user.password}`,
    )
    .join("\n\n"),
  { mode: 0o600 },
);
console.log(
  "Dados demonstrativos criados. Credenciais individuais em .local/acesso.txt (arquivo ignorado pelo Git).",
);
await db.$disconnect();
