"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp } from "@/lib/ip";
import { rateLimitPersistent } from "@/lib/mcp/rate-limit";
import { provisionTenant, signupEnabled } from "@/lib/provision-tenant";

export type SignUpField = "businessName" | "name" | "email" | "password";
export type SignUpResult = { ok: true } | { ok: false; error: string; field?: SignUpField };

const schema = z.object({
  businessName: z.string().trim().min(1, "You must fill in business name").max(60, "Business name cannot exceed 60 characters"),
  name: z.string().trim().min(1, "You must fill in your name").max(120, "Name cannot exceed 120 characters"),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(160),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

/**
 * Public sign-up: a new cafe (tenant) and its owner's login. Only on a
 * deployment that turned it on (SIGNUP_ENABLED). Limited per IP because it is
 * open to anyone. The browser signs the owner in afterwards.
 */
export async function signUp(input: unknown): Promise<SignUpResult> {
  if (!signupEnabled()) return { ok: false, error: "Sign-up is not available" };

  const ip = clientIp(await headers()) ?? "unknown";
  const { limited } = await rateLimitPersistent(`signup:${ip}`, 5, 60 * 60 * 1000);
  if (limited) return { ok: false, error: "Too many sign-ups from this network. Try again in an hour." };

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path[0] as SignUpField };
  }
  const v = parsed.data;

  const res = await provisionTenant({
    name: v.businessName,
    slug: null,
    ownerName: v.name,
    ownerEmail: v.email,
    password: v.password,
    mustChangePassword: false,
  });
  if (!res.ok) return { ok: false, error: res.error, field: res.field === "ownerEmail" ? "email" : undefined };
  return { ok: true };
}
