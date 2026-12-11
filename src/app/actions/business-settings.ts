"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getTenant, getTenantId, tenantAdminFor } from "@/lib/tenant";
import { getCurrentProfile } from "@/lib/auth";
import { cleanStory } from "@/components/menu-book/story";

export type BusinessSettings = {
  name: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string | null;
};

export type BusinessSettingsField = "name" | "address" | "phone" | "email" | "website";

type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Partial<Record<BusinessSettingsField, string>> };

const EMPTY: BusinessSettings = { name: "", address: "", phone: "", email: "", website: "", logoUrl: null };

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("business_settings")
    .select("name, address, phone, email, website, logo_url")
    .eq("id", 1)
    .maybeSingle();
  if (!data) return EMPTY;
  return {
    name: data.name ?? "",
    address: data.address ?? "",
    phone: data.phone ?? "",
    email: data.email ?? "",
    website: data.website ?? "",
    logoUrl: data.logo_url ?? null,
  };
}

/**
 * The name and logo shown in the header and on the login page. Read with the
 * service client because the login page has no session yet; both are public.
 * A shared login page (multi-tenant, nobody signed in) has no tenant, so no brand.
 */
export async function getBusinessBrand(): Promise<{ name: string; logoUrl: string | null }> {
  try {
    const tenantId = await getTenantId();
    if (!tenantId) return { name: "", logoUrl: null };
    const { data } = await tenantAdminFor(tenantId)
      .from("business_settings")
      .select("name, logo_url")
      .eq("id", 1)
      .maybeSingle();
    return { name: data?.name ?? "", logoUrl: data?.logo_url ?? null };
  } catch {
    return { name: "", logoUrl: null };
  }
}

const schema = z.object({
  name: z.string().trim().min(1, "You must fill in business name").max(60, "Business name cannot exceed 60 characters"),
  address: z.string().trim().max(250, "Address cannot exceed 250 characters"),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number cannot exceed 20 characters")
    .regex(/^[0-9+()\-\s]*$/, "Phone number can only have digits, spaces, and + ( ) -"),
  email: z
    .string()
    .trim()
    .max(120, "Email cannot exceed 120 characters")
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email, like name@business.com"),
  website: z
    .string()
    .trim()
    .max(120, "Website cannot exceed 120 characters")
    .refine((v) => v === "" || /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(v), "Enter a valid website, like business.com"),
  logoUrl: z.string().url().nullable(),
});

export async function updateBusinessSettings(input: BusinessSettings): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can change general settings" };

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<BusinessSettingsField, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as BusinessSettingsField;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the highlighted fields", fieldErrors };
  }

  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({
      name: v.name,
      address: v.address,
      phone: v.phone,
      email: v.email,
      website: v.website,
      logo_url: v.logoUrl,
      updated_at: new Date().toISOString(),
      updated_by: profile.id,
    })
    .eq("id", 1)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "General settings could not be saved" };
  // The logo shows in the header of every back-office page and on the login page.
  revalidatePath("/", "layout");
  return { ok: true };
}

const menuBookTheme = z.enum(["classic", "modern", "elegant", "dark", "story"]);

/** The tenant's menu book theme (Classic until an admin picks another). */
export async function getMenuBookTheme(): Promise<z.infer<typeof menuBookTheme>> {
  const supabase = await createClient();
  const { data } = await supabase.from("business_settings").select("menu_book_theme").eq("id", 1).maybeSingle();
  const parsed = menuBookTheme.safeParse((data as { menu_book_theme?: string } | null)?.menu_book_theme);
  return parsed.success ? parsed.data : "classic";
}

/** Set the tenant's menu book theme (admins, like the other general settings). */
export async function setMenuBookTheme(theme: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can change the menu book theme" };
  const parsed = menuBookTheme.safeParse(theme);
  if (!parsed.success) return { ok: false, error: "Unknown theme" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({ menu_book_theme: parsed.data, updated_at: new Date().toISOString(), updated_by: profile.id })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Couldn't save the theme" };
  revalidatePath("/menu-book");
  return { ok: true };
}

/**
 * Save the Story book's layout and words (admins): the canvas sends the whole
 * config; it's cleaned field by field before it's stored.
 */
export async function setMenuBookStory(config: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can change the menu book" };
  const story = cleanStory(config);
  if (!story) return { ok: false, error: "Nothing to save" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({ menu_book_story: story, updated_at: new Date().toISOString(), updated_by: profile.id })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Couldn't save the menu book" };
  revalidatePath("/menu-book");
  return { ok: true };
}

/** Whether the public menu link is on, which variant it shows, and the tenant slug it uses (/menu/<slug>). */
export async function getMenuSharing(): Promise<{ isPublic: boolean; photos: boolean; slug: string | null }> {
  const profile = await getCurrentProfile();
  if (!profile) return { isPublic: false, photos: true, slug: null };
  const supabase = await createClient();
  const [{ data }, tenant] = await Promise.all([
    supabase.from("business_settings").select("menu_public, menu_public_photos").eq("id", 1).maybeSingle(),
    getTenant(profile.tenant_id),
  ]);
  const d = data as { menu_public?: boolean; menu_public_photos?: boolean } | null;
  return { isPublic: !!d?.menu_public, photos: d?.menu_public_photos ?? true, slug: tenant?.slug ?? null };
}

/** The public menu link: on or off, and with photos or text only (admins). */
export async function setMenuSharing(input: { isPublic: boolean; photos: boolean }): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can share the menu" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({ menu_public: !!input.isPublic, menu_public_photos: !!input.photos, updated_at: new Date().toISOString(), updated_by: profile.id })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Couldn't save" };
  revalidatePath("/menu-book");
  return { ok: true };
}
