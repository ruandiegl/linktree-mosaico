import { db, production, transaction } from "../server/config.js";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
if (production)
  throw new Error("A demonstração não pode ser criada em produção.");
try {
  const initialized = await transaction(async (tx) => {
    const organization = await tx.organization.findUnique({
      where: { slug: "mosaico-labs" },
    });
    if (
      !organization ||
      existsSync(path.join(".local", `home-demo-${organization.id}.done`))
    )
      return;
    if (
      await tx.auditEvent.findFirst({
        where: {
          organizationId: organization.id,
          action: "home.demo.initialized",
        },
      })
    )
      return organization.id;
    // Only the original demo identity is updated; customized company data is preserved.
    if (
      organization.name === "Mosaico Labs" &&
      organization.description ===
        "Conectando pessoas, ferramentas e boas ideias."
    )
      await tx.organization.update({
        where: { id: organization.id },
        data: {
          name: "Mosaico & Co.",
          description: "Gerar vendas é o nosso trabalho.",
          version: { increment: 1 },
        },
      });
    const responsible = await tx.membership.findFirst({
      where: {
        organizationId: organization.id,
        role: "OWNER",
        status: "ACTIVE",
      },
    });
    const section = await tx.catalogSection.findFirst({
      where: {
        organizationId: organization.id,
        isDefault: true,
        archivedAt: null,
      },
    });
    if (!responsible || !section) return;
    if (
      !(await tx.catalogLink.count({
        where: {
          organizationId: organization.id,
          showOnHomepage: true,
          visibility: "PUBLIC",
        },
      }))
    ) {
      const next =
        ((
          await tx.catalogLink.aggregate({
            where: { organizationId: organization.id },
            _max: { position: true },
          })
        )._max.position ?? -1) + 1;
      const links = [
        [
          "Vamos fazer sua empresa vender mais",
          "Conheça as soluções da Mosaico & Co.",
          "Globe",
          "solucoes",
        ],
        [
          "Fale com a nossa equipe",
          "O próximo passo da sua marca começa com uma conversa.",
          "MessagesSquare",
          "contato",
        ],
        [
          "Conheça a Mosaico",
          "Estratégia, criação e resultado no mesmo lugar.",
          "HeartHandshake",
          "sobre",
        ],
        [
          "Nossos projetos",
          "Ideias que saem do papel e geram resultados.",
          "Figma",
          "projetos",
        ],
        [
          "Conteúdos e novidades",
          "Um olhar Mosaico para o seu negócio.",
          "BookOpen",
          "conteudos",
        ],
        [
          "Faça parte da equipe",
          "Vamos construir o próximo capítulo juntos.",
          "Link2",
          "carreiras",
        ],
      ];
      for (const [i, [title, description, icon, channel]] of links.entries()) {
        const url = `https://example.com/?canal=${channel}`;
        await tx.catalogLink.create({
          data: {
            organizationId: organization.id,
            sectionId: section.id,
            responsibleMembershipId: responsible.id,
            createdById: responsible.userId,
            title,
            description,
            icon,
            url,
            normalizedUrl: url,
            position: next + i,
            featured: i < 2,
            visibility: "PUBLIC",
            showOnHomepage: true,
          },
        });
      }
    }
    await tx.auditEvent.create({
      data: {
        organizationId: organization.id,
        actorUserId: responsible.userId,
        action: "home.demo.initialized",
        entityType: "Organization",
        entityId: organization.id,
        requestId: "local-demo",
        reason:
          "Links simulados autorizados pelo usuário para a demonstração local.",
      },
    });
    return organization.id;
  });
  // Keep initialization durable even after the audit retention worker runs.
  if (initialized) {
    mkdirSync(".local", { recursive: true });
    writeFileSync(
      path.join(".local", `home-demo-${initialized}.done`),
      "initialized\n",
      { mode: 0o600 },
    );
  }
  console.log(
    "Página demonstrativa preparada; links e alterações existentes preservados.",
  );
} finally {
  await db.$disconnect();
}
