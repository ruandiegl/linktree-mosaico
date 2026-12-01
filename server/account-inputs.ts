import { z } from "zod";
import { id } from "./rules.js";

const password = z.string().min(15).max(128).optional();
const reason = z.string().trim().min(3).max(500);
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
