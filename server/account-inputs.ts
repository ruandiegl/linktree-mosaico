import { z } from "zod";
import { id, version } from "./rules.js";

export const passwordSchema = z
  .string()
  .min(8, "Use pelo menos 8 caracteres.")
  .max(128, "Use até 128 caracteres.");
const password = passwordSchema.optional();
const reason = z.string().trim().min(3).max(500);
export const selfPasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: passwordSchema,
    passwordConfirmation: z.string().min(1).max(128),
  })
  .strict()
  .refine((input) => input.password === input.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não coincidem. Repita a nova senha.",
  })
  .refine((input) => input.password !== input.currentPassword, {
    path: ["password"],
    message: "Use uma senha diferente da atual.",
  });
export const memberProvisionSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    name: z.string().trim().min(1).max(100),
    role: z.enum(["MEMBER", "EDITOR", "ADMIN"]).default("MEMBER"),
    password,
    reason,
  })
  .strict();
export const memberPasswordSchema = z
  .object({ password, reason, confirmedTargetId: id })
  .strict();

const memberAccountInput = {
  version,
  confirmedTargetId: id,
  reason,
  replacementMembershipId: id.optional(),
};
export const memberAccountStatusSchema = z
  .object({ ...memberAccountInput, status: z.enum(["ACTIVE", "DISABLED"]) })
  .strict();
export const memberAccountDeleteSchema = z
  .object({
    ...memberAccountInput,
    confirmedEmail: z.string().trim().toLowerCase().pipe(z.email()),
  })
  .strict();
