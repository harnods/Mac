"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";

export type CommentRecordType = "daily_stock_count" | "stock_count" | "stock_adjustment";

export type RecordComment = {
  id: string;
  parentId: string | null;
  body: string;
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
};

type ActionResult = { ok: true } | { ok: false; error: string };

const RECORD_TYPES = ["daily_stock_count", "stock_count", "stock_adjustment"] as const;

/** A record's comments, oldest first (threads are built by the component). */
export async function getRecordComments(type: CommentRecordType, recordId: string): Promise<RecordComment[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("record_comments")
    .select("id, parent_id, body, author_id, created_at, author:profiles!author_id(full_name, email)")
    .eq("record_type", type)
    .eq("record_id", recordId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as unknown as {
    id: string;
    parent_id: string | null;
    body: string;
    author_id: string | null;
    created_at: string;
    author: Updater | null;
  }[]).map((c) => ({
    id: c.id,
    parentId: c.parent_id,
    body: c.body,
    authorId: c.author_id,
    authorName: c.author ? updaterName(c.author) : null,
    createdAt: c.created_at,
  }));
}

const addSchema = z.object({
  type: z.enum(RECORD_TYPES),
  recordId: z.string().uuid(),
  parentId: z.string().uuid().nullable().optional(),
  body: z.string().trim().min(1, "You must fill in comment").max(2000),
  path: z.string().startsWith("/"),
});

/** Add a comment, or a reply to one (a reply to a reply joins the same thread). */
export async function addRecordComment(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  const parsed = addSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { type, recordId, parentId, body, path } = parsed.data;

  const supabase = await createClient();
  let threadId: string | null = parentId ?? null;
  if (threadId) {
    const { data: parent } = await supabase
      .from("record_comments")
      .select("id, parent_id, record_id")
      .eq("id", threadId)
      .maybeSingle();
    if (!parent || parent.record_id !== recordId) return { ok: false, error: "Comment not found" };
    threadId = (parent.parent_id as string | null) ?? (parent.id as string);
  }

  const { error } = await supabase
    .from("record_comments")
    .insert({ record_type: type, record_id: recordId, parent_id: threadId, body, author_id: profile.id });
  if (error) return { ok: false, error: error.message };
  revalidatePath(path);
  return { ok: true };
}

/** Delete your own comment (with its replies). */
export async function deleteRecordComment(id: string, path: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("record_comments").delete({ count: "exact" }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  if (!count) return { ok: false, error: "You can only delete your own comments" };
  revalidatePath(path);
  return { ok: true };
}
