import argon2 from "argon2";
import { z } from "zod";
import { db, transaction } from "../server/config.js";
import { passwordSchema } from "../server/account-inputs.js";
const input = z
  .object({
    email: z.email(),
    password: passwordSchema,
    name: z.string().trim().min(1).max(100),
    organization: z.string().trim().min(1).max(100),
  })
  .parse({
    email: process.env.BOOTSTRAP_EMAIL?.trim().toLowerCase(),
    password: process.env.BOOTSTRAP_PASSWORD,
    name: process.env.BOOTSTRAP_NAME,
    organization: process.env.BOOTSTRAP_ORGANIZATION,
  });
try {
  const passwordHash = await argon2.hash(input.password);
  const result = await transaction(async (tx) => {
    if ((await tx.organization.count()) || (await tx.user.count()))
      throw new Error(
        "Bootstrap exige um banco novo. Dados existentes foram preservados.",
      );
    const organization = await tx.organization.create({
      data: { name: input.organization, slug: "empresa" },
    });
    const user = await tx.user.create({
      data: {
        emailNormalized: input.email,
        displayName: input.name,
        passwordHash,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        platformRole: "DEVELOPER_ADMIN",
      },
    });
    await tx.membership.create({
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
    await tx.catalogSection.create({
      data: {
        organizationId: organization.id,
        name: "Geral",
        position: 0,
        isDefault: true,
      },
    });
    await tx.auditEvent.create({
      data: {
        organizationId: organization.id,
        actorUserId: user.id,
        action: "security.bootstrap.completed",
        entityType: "Organization",
        entityId: organization.id,
        reason: "Bootstrap operacional em banco novo",
        requestId: "bootstrap",
      },
    });
    return { organizationId: organization.id };
  });
  console.log(JSON.stringify({ event: "bootstrap.completed", ...result }));
} finally {
  await db.$disconnect();
}
