// One-time initialization of the explicitly authorized presentation environment.
// Inputs contain Argon2id hashes only. This is never an application start hook.
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

if (
  process.env.RAILWAY_PROJECT_ID !== "30c69a03-c3c7-4546-a8d0-e3f199ce2796" ||
  process.env.RAILWAY_ENVIRONMENT_ID !== "72d6b591-ddee-4ac7-91e7-01201982a0ea"
)
  throw new Error("Bootstrap restrito ao ambiente de apresentação autorizado.");

const input = z
  .object({
    organizationId: z.uuid(),
    accounts: z
      .array(
        z
          .object({
            email: z.email(),
            name: z.string().min(1).max(100),
            role: z.enum(["OWNER", "EDITOR", "MEMBER"]),
            technical: z.boolean(),
            passwordHash: z.string().regex(/^\$argon2id\$v=19\$/),
          })
          .strict(),
      )
      .length(3),
    source: z.object({
      brand: z.object({
        name: z.string(),
        description: z.string(),
        socialLinks: z.array(
          z.object({ name: z.string(), url: z.url(), icon: z.string() }),
        ),
      }),
      categories: z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            itemIds: z.array(z.uuid()),
          }),
        )
        .min(1),
      links: z.array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          description: z.string(),
          url: z.url().refine((v) => new URL(v).protocol === "https:"),
          icon: z.string(),
          featured: z.boolean(),
        }),
      ),
    }),
  })
  .parse(JSON.parse(process.env.PRESENTATION_BOOTSTRAP_JSON || "null"));
if (
  input.organizationId !== process.env.DEPLOYMENT_ORGANIZATION_ID ||
  input.accounts.filter((a) => a.technical && a.role === "OWNER").length !==
    1 ||
  input.accounts.filter((a) => a.technical).length !== 1
)
  throw new Error("Identidade de apresentação inválida.");

const db = new PrismaClient();
try {
  const result = await db.$transaction(
    async (tx) => {
      const existing = await tx.organization.findUnique({
        where: { id: input.organizationId },
      });
      if (existing)
        return {
          event: "presentation.already_initialized",
          organizationId: existing.id,
        };
      if ((await tx.organization.count()) || (await tx.user.count()))
        throw new Error("O bootstrap requer um banco vazio.");
      const { source } = input;
      const organization = await tx.organization.create({
        data: {
          id: input.organizationId,
          slug: "mosaico-labs",
          name: source.brand.name,
          description: source.brand.description,
          theme: { publicHome: { socialLinks: source.brand.socialLinks } },
          supportContact:
            "Entre em contato com a equipe de tecnologia da Mosaico Labs.",
        },
      });
      let responsible;
      for (const account of input.accounts) {
        const user = await tx.user.create({
          data: {
            emailNormalized: account.email,
            displayName: account.name,
            passwordHash: account.passwordHash,
            status: "ACTIVE",
            emailVerifiedAt: new Date(),
            platformRole: account.technical ? "DEVELOPER_ADMIN" : "USER",
          },
        });
        const membership = await tx.membership.create({
          data: {
            organizationId: organization.id,
            userId: user.id,
            role: account.role,
            dashboard: {
              create: {
                sections: {
                  create: { name: "Geral", position: 0, isDefault: true },
                },
              },
            },
          },
        });
        if (account.role === "OWNER") responsible = membership;
      }
      if (!responsible) throw new Error("Responsável obrigatório.");
      const sections = new Map();
      for (const [position, category] of source.categories.entries()) {
        const section = await tx.catalogSection.create({
          data: {
            organizationId: organization.id,
            name: category.name,
            position,
            isDefault: position === 0,
          },
        });
        for (const linkId of category.itemIds) sections.set(linkId, section.id);
      }
      for (const [position, link] of source.links.entries()) {
        if (!sections.has(link.id)) throw new Error("Link sem categoria.");
        await tx.catalogLink.create({
          data: {
            organizationId: organization.id,
            sectionId: sections.get(link.id),
            responsibleMembershipId: responsible.id,
            createdById: responsible.userId,
            title: link.title,
            description: link.description,
            url: link.url,
            normalizedUrl: link.url,
            icon: link.icon.startsWith("asset:") ? "Globe" : link.icon,
            position,
            featured: link.featured,
            showOnHomepage: true,
            visibility: "PUBLIC",
            seedOnboarding: true,
          },
        });
      }
      await tx.auditEvent.create({
        data: {
          organizationId: organization.id,
          actorUserId: responsible.userId,
          action: "security.presentation.bootstrap",
          entityType: "Organization",
          entityId: organization.id,
          requestId: "railway-presentation",
          reason:
            "Ambiente isolado e três contas autorizados pelo usuário em 01/12/2026.",
        },
      });
      return {
        event: "presentation.initialized",
        organizationId: organization.id,
        accounts: input.accounts.length,
        publicLinks: source.links.length,
      };
    },
    { isolationLevel: "Serializable", timeout: 30000 },
  );
  console.log(JSON.stringify(result));
} finally {
  await db.$disconnect();
}
