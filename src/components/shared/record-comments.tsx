"use client";

import { Fragment, useEffect, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Button, ButtonGroup, DetailSection, Icon, Popover, Text, Textarea, Tooltip, toast } from "@/pixel";
import { SmilePlus } from "@/pixel/icons";
import { formatDateTime } from "@/lib/format";
import { REACTION_EMOJI } from "@/lib/comments";
import {
  addRecordComment,
  deleteRecordComment,
  getMentionableUsers,
  toggleCommentReaction,
  type CommentMention,
  type CommentRecordType,
  type RecordComment,
} from "@/app/actions/record-comments";

const muted = { color: "var(--mp-colors-text-secondary)" } as const;

/** The "@query" being typed just before the caret, if any. */
function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null; // part of an email, not a mention
  const query = before.slice(at + 1);
  if (query.length > 40 || /\n/.test(query)) return null;
  return { start: at, query };
}

/** The comment box: type "@" to mention someone (a list of people opens under the box). */
function CommentBox({
  id,
  onSubmit,
}: {
  id: string;
  onSubmit: (body: string, mentions: CommentMention[]) => Promise<string | null>;
}) {
  const [body, setBody] = useState("");
  const [mentions, setMentions] = useState<CommentMention[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [people, setPeople] = useState<CommentMention[] | null>(null);
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [active, setActive] = useState(0);

  // Load the people to mention the first time "@" is typed.
  useEffect(() => {
    if (mention && people === null) void getMentionableUsers().then(setPeople);
  }, [mention, people]);

  const matches = mention
    ? (people ?? []).filter((p) => p.name.toLowerCase().includes(mention.query.toLowerCase())).slice(0, 6)
    : [];

  function pick(person: CommentMention) {
    if (!mention) return;
    const caret = mention.start + 1 + mention.query.length;
    setBody(`${body.slice(0, mention.start)}@${person.name} ${body.slice(caret)}`);
    setMentions((prev) => (prev.some((m) => m.id === person.id) ? prev : [...prev, person]));
    setMention(null);
    const pos = mention.start + person.name.length + 2;
    requestAnimationFrame(() => {
      const el = document.getElementById(id) as HTMLTextAreaElement | null;
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!mention || matches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      pick(matches[active]);
    } else if (e.key === "Escape") {
      setMention(null);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) {
      setError("You must fill in comment");
      return;
    }
    setError(null);
    start(async () => {
      const err = await onSubmit(body.trim(), mentions);
      if (err) {
        setError(err);
        return;
      }
      setBody("");
      setMentions([]);
    });
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
      <div style={{ position: "relative" }}>
        <Textarea
          id={id}
          aria-label="New comment"
          rows={2}
          maxLength={2000}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setError(null);
            setMention(mentionQueryAt(e.target.value, e.target.selectionStart ?? e.target.value.length));
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setTimeout(() => setMention(null), 150)}
          isInvalid={!!error}
          isFullWidth
        />
        {mention && matches.length > 0 && (
          // People to mention, under the box.
          <div className="pxl-popover pxl-popover--bottom-start" role="listbox" style={{ left: 0, minWidth: 240 }}>
            <div className="pxl-popover-list">
              {matches.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  className="pxl-popover-list-item"
                  data-active={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(p)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {error && (
        <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
          {error}
        </Text>
      )}
      {/* The submit button on the right, like a form footer. */}
      <ButtonGroup footer>
        <Button type="submit" variant="secondary" isLoading={pending}>
          Add comment
        </Button>
      </ButtonGroup>
    </form>
  );
}

/** The comment text with its @mentions highlighted. */
function CommentBody({ body, mentions }: { body: string; mentions: CommentMention[] }) {
  const names = mentions.map((m) => `@${m.name}`).sort((a, b) => b.length - a.length);
  if (names.length === 0) return <>{body}</>;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = body.split(new RegExp(`(${escaped.join("|")})`, "g"));
  return (
    <>
      {parts.map((part, i) =>
        names.includes(part) ? (
          <Text as="span" key={i} weight="semiBold" style={{ color: "var(--mp-colors-text-link)" }}>
            {part}
          </Text>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Reactions under a comment: chips with counts (yours highlighted) and a picker. */
function Reactions({
  comment,
  currentUserId,
  onToggle,
}: {
  comment: RecordComment;
  currentUserId: string | null;
  onToggle: (emoji: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
      {comment.reactions.map((r) => {
        const mine = !!currentUserId && r.userIds.includes(currentUserId);
        return (
          <Tooltip key={r.emoji} content={r.names.join(", ")}>
            <button
              type="button"
              className="pxl-reaction"
              data-mine={mine || undefined}
              aria-pressed={mine}
              aria-label={`${r.emoji} ${r.userIds.length}`}
              onClick={() => onToggle(r.emoji)}
            >
              <span aria-hidden="true">{r.emoji}</span>
              {r.userIds.length}
            </button>
          </Tooltip>
        );
      })}
      <Popover
        isOpen={open}
        onClose={() => setOpen(false)}
        trigger={
          <Tooltip content="Add reaction">
            <Button type="button" variant="ghost" size="sm" iconOnly aria-label="Add reaction" onClick={() => setOpen((o) => !o)}>
              <Icon size="sm">
                <SmilePlus />
              </Icon>
            </Button>
          </Tooltip>
        }
      >
        <div style={{ display: "flex", gap: "var(--mp-spacing-1)", padding: "0 var(--mp-spacing-2)" }}>
          {REACTION_EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="pxl-reaction-pick"
              aria-label={`React ${emoji}`}
              onClick={() => {
                setOpen(false);
                onToggle(emoji);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      </Popover>
    </div>
  );
}

/** One comment: avatar, name, time, text, reactions, and Delete for your own. */
function CommentItem({
  comment,
  currentUserId,
  canDelete,
  onDelete,
  onReact,
}: {
  comment: RecordComment;
  currentUserId: string | null;
  canDelete: boolean;
  onDelete: () => void;
  onReact: (emoji: string) => void;
}) {
  const name = comment.authorName ?? "Deleted user";
  return (
    <div style={{ display: "flex", gap: "var(--mp-spacing-3)", alignItems: "flex-start" }}>
      <Avatar alt={name} fallback={name} size="lg" />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "var(--mp-spacing-2)", flexWrap: "wrap" }}>
          <Text as="span" weight="semiBold">
            {name}
          </Text>
          <Text as="span" size="body-small" style={muted}>
            {formatDateTime(comment.createdAt)}
          </Text>
          {canDelete && (
            <span style={{ marginLeft: "auto" }}>
              <Button type="button" variant="textLink" onClick={onDelete}>
                Delete
              </Button>
            </span>
          )}
        </div>
        <Text as="p" size="body" style={{ whiteSpace: "pre-wrap", margin: 0 }}>
          <CommentBody body={comment.body} mentions={comment.mentions} />
        </Text>
        <Reactions comment={comment} currentUserId={currentUserId} onToggle={onReact} />
      </div>
    </div>
  );
}

/**
 * Comments on a record (daily stock count, stock count, stock adjustment):
 * add a comment (type "@" to mention someone), react with an emoji, delete
 * your own.
 */
export function RecordComments({
  type,
  recordId,
  comments,
  currentUserId,
  isAdmin = false,
  bare = false,
}: {
  type: CommentRecordType;
  recordId: string;
  comments: RecordComment[];
  currentUserId: string | null;
  isAdmin?: boolean;
  /** Without the section title (inside a Comments tab). */
  bare?: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const canDelete = (c: RecordComment) => isAdmin || (!!currentUserId && c.authorId === currentUserId);

  async function add(body: string, mentions: CommentMention[]): Promise<string | null> {
    const res = await addRecordComment({ type, recordId, body, mentions, path });
    if (!res.ok) return res.error;
    toast.success("Comment added");
    router.refresh();
    return null;
  }

  async function react(commentId: string, emoji: string) {
    const res = await toggleCommentReaction(commentId, emoji, path);
    if (!res.ok) {
      // A failed reaction has no field to show it under.
      toast.error(res.error); // pixel-police-allow-toast-error
      return;
    }
    router.refresh();
  }

  async function remove(id: string) {
    const res = await deleteRecordComment(id, path);
    if (!res.ok) {
      toast.error(res.error); // pixel-police-allow-toast-error
      return;
    }
    toast.success("Comment deleted");
    router.refresh();
  }

  const body = (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)", maxWidth: "var(--form-max-width)" }}>
      {comments.length === 0 && (
        <Text as="span" style={muted}>
          No comments yet.
        </Text>
      )}
      {comments.map((c) => (
        <CommentItem
          key={c.id}
          comment={c}
          currentUserId={currentUserId}
          canDelete={canDelete(c)}
          onDelete={() => void remove(c.id)}
          onReact={(emoji) => void react(c.id, emoji)}
        />
      ))}
      <CommentBox id={`comment-${recordId}`} onSubmit={add} />
    </div>
  );
  if (bare) return body;
  return <DetailSection title={`Comments${comments.length ? ` (${comments.length})` : ""}`}>{body}</DetailSection>;
}
