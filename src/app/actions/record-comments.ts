"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";
import { REACTION_EMOJI } from "@/lib/comments";

export type CommentRecordType = "daily_stock_count" | "stock_count" | "stock_adjustment";

export type CommentMention = { id: string; name: string };
export type CommentReaction = { emoji: string; userIds: string[]; names: string[] };

export type RecordComment = {
  id: string;
  body: string;
  mentions: CommentMention[];
  reactions: CommentReaction[];
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
};

type ActionResult = { ok: true } | { ok: false; error: string };

const RECORD_TYPES = ["daily_stock_count", "stock_count", "stock_adjustment"] as const;

/** A record's comments, oldest first, with their reactions. */
export async function getRecordComments(type: CommentRecordType, recordId: string): Promise<RecordComment[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("record_comments")
    .select(
      "id, body, mentions, author_id, created_at, author:profiles!author_id(full_name, email), reactions:record_comment_reactions(emoji, user_id, user:profiles!user_id(full_name, email))",
    )
    .eq("record_type", type)
    .eq("record_id", recordId)
    .order("created_at", { ascending: true });

  return ((data ?? []) as unknown as {
    id: string;
    body: string;
    mentions: CommentMention[] | null;
    author_id: string | null;
    created_at: string;
    author: Updater | null;
    reactions: { emoji: string; user_id: string; user: Updater | null }[] | null;
  }[]).map((c) => {
    const byEmoji = new Map<string, CommentReaction>();
    for (const r of c.reactions ?? []) {
      const entry = byEmoji.get(r.emoji) ?? { emoji: r.emoji, userIds: [], names: [] };
      entry.userIds.push(r.user_id);
      entry.names.push(r.user ? updaterName(r.user) : "Someone");
      byEmoji.set(r.emoji, entry);
    }
    return {
      id: c.id,
      body: c.body,
      mentions: c.mentions ?? [],
      reactions: [...byEmoji.values()],
      authorId: c.author_id,
      authorName: c.author ? updaterName(c.author) : null,
      createdAt: c.created_at,
    };
  });
}

/** People who can be @mentioned: everyone with a login that isn't revoked. */
export async function getMentionableUsers(): Promise<CommentMention[]> {
  const profile = await getCurrentProfile();
  if (!profile) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .is("revoked_at", null)
    .order("full_name");
  return ((data ?? []) as { id: string; full_name: string | null; email: string | null }[])
    .map((p) => ({ id: p.id, name: p.full_name?.trim() || p.email || "User" }))
    .filter((p) => p.id !== profile.id);
}

const addSchema = z.object({
  type: z.enum(RECORD_TYPES),
  recordId: z.string().uuid(),
  body: z.string().trim().min(1, "You must fill in comment").max(2000),
  mentions: z.array(z.object({ id: z.string().uuid(), name: z.string().min(1).max(120) })).max(20).default([]),
  path: z.string().startsWith("/"),
});

/** Add a comment (with the people it @mentions). */
export async function addRecordComment(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  const parsed = addSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { type, recordId, body, mentions, path } = parsed.data;
  // Keep only mentions still written in the text.
  const kept = [...new Map(mentions.filter((m) => body.includes(`@${m.name}`)).map((m) => [m.id, m])).values()];

  const supabase = await createClient();
  const { error } = await supabase
    .from("record_comments")
    .insert({ record_type: type, record_id: recordId, body, mentions: kept, author_id: profile.id });
  if (error) return { ok: false, error: error.message };
  revalidatePath(path);
  return { ok: true };
}

/** Add or remove your reaction on a comment. */
export async function toggleCommentReaction(commentId: string, emoji: string, path: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!REACTION_EMOJI.includes(emoji)) return { ok: false, error: "Unknown reaction" };
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("record_comment_reactions")
    .select("comment_id")
    .eq("comment_id", commentId)
    .eq("user_id", profile.id)
    .eq("emoji", emoji)
    .maybeSingle();
  const { error } = existing
    ? await supabase
        .from("record_comment_reactions")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", profile.id)
        .eq("emoji", emoji)
    : await supabase.from("record_comment_reactions").insert({ comment_id: commentId, user_id: profile.id, emoji });
  if (error) return { ok: false, error: error.message };
  revalidatePath(path);
  return { ok: true };
}

/** Delete your own comment. */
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
