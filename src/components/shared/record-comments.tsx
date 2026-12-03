"use client";

import { useState, useTransition, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Button, ButtonGroup, DetailSection, Drawer, DrawerBody, DrawerCloseButton, DrawerHeader, Text, Textarea, toast } from "@/pixel";
import { formatDateTime } from "@/lib/format";
import {
  addRecordComment,
  deleteRecordComment,
  type CommentRecordType,
  type RecordComment,
} from "@/app/actions/record-comments";

const muted = { color: "var(--mp-colors-text-secondary)" } as const;

/** Write a comment or a reply: a textarea and its submit button. */
function CommentBox({
  id,
  placeholderLabel,
  submitLabel,
  onSubmit,
  onCancel,
  autoFocus = false,
}: {
  id: string;
  placeholderLabel: string;
  submitLabel: string;
  onSubmit: (body: string) => Promise<string | null>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) {
      setError("You must fill in comment");
      return;
    }
    setError(null);
    start(async () => {
      const err = await onSubmit(body.trim());
      if (err) {
        setError(err);
        return;
      }
      setBody("");
    });
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
      <Textarea
        id={id}
        aria-label={placeholderLabel}
        rows={2}
        maxLength={2000}
        autoFocus={autoFocus}
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          setError(null);
        }}
        isInvalid={!!error}
        isFullWidth
      />
      {error && (
        <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
          {error}
        </Text>
      )}
      {/* The submit button on the right, like a form footer. */}
      <ButtonGroup footer>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="secondary" isLoading={pending}>
          {submitLabel}
        </Button>
      </ButtonGroup>
    </form>
  );
}

/** One comment: avatar, name, time, text, and its actions. */
function CommentItem({
  comment,
  canDelete,
  onReply,
  onDelete,
}: {
  comment: RecordComment;
  canDelete: boolean;
  onReply?: () => void;
  onDelete: () => void;
}) {
  const name = comment.authorName ?? "Deleted user";
  return (
    <div style={{ display: "flex", gap: "var(--mp-spacing-3)", alignItems: "flex-start" }}>
      <Avatar alt={name} fallback={name} size="md" />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "var(--mp-spacing-2)", flexWrap: "wrap" }}>
          <Text as="span" weight="semiBold">
            {name}
          </Text>
          <Text as="span" size="body-small" style={muted}>
            {formatDateTime(comment.createdAt)}
          </Text>
        </div>
        <Text as="p" size="body" style={{ whiteSpace: "pre-wrap", margin: 0 }}>
          {comment.body}
        </Text>
        <div style={{ display: "flex", gap: "var(--mp-spacing-4)" }}>
          {onReply && (
            <Button type="button" variant="textLink" onClick={onReply}>
              Reply
            </Button>
          )}
          {canDelete && (
            <Button type="button" variant="textLink" onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Comments on a record (daily stock count, stock count, stock adjustment):
 * add a comment, reply to one (one level of replies), delete your own.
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
  /** Without the section title (inside the comments drawer). */
  bare?: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const threads = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);
  const canDelete = (c: RecordComment) => isAdmin || (!!currentUserId && c.authorId === currentUserId);

  async function add(body: string, parentId: string | null): Promise<string | null> {
    const res = await addRecordComment({ type, recordId, parentId, body, path });
    if (!res.ok) return res.error;
    toast.success(parentId ? "Reply added" : "Comment added");
    setReplyTo(null);
    router.refresh();
    return null;
  }

  async function remove(id: string) {
    const res = await deleteRecordComment(id, path);
    if (!res.ok) {
      // A failed delete has no field to show it under.
      toast.error(res.error); // pixel-police-allow-toast-error
      return;
    }
    toast.success("Comment deleted");
    router.refresh();
  }

  const body = (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)", maxWidth: "var(--form-max-width)" }}>
        {threads.length === 0 && (
          <Text as="span" style={muted}>
            No comments yet.
          </Text>
        )}
        {threads.map((c) => (
          <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            <CommentItem
              comment={c}
              canDelete={canDelete(c)}
              onReply={() => setReplyTo(c.id)}
              onDelete={() => void remove(c.id)}
            />
            {/* Replies sit under the comment, lined up with its text. */}
            {(repliesOf(c.id).length > 0 || replyTo === c.id) && (
              <div
                style={{
                  marginLeft: "calc(32px + var(--mp-spacing-3))",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--mp-spacing-3)",
                }}
              >
                {repliesOf(c.id).map((r) => (
                  <CommentItem
                    key={r.id}
                    comment={r}
                    canDelete={canDelete(r)}
                    onReply={() => setReplyTo(c.id)}
                    onDelete={() => void remove(r.id)}
                  />
                ))}
                {replyTo === c.id && (
                  <CommentBox
                    id={`reply-${c.id}`}
                    placeholderLabel={`Reply to ${c.authorName ?? "comment"}`}
                    submitLabel="Reply"
                    autoFocus
                    onCancel={() => setReplyTo(null)}
                    onSubmit={(body) => add(body, c.id)}
                  />
                )}
              </div>
            )}
          </div>
        ))}
        <CommentBox id={`comment-${recordId}`} placeholderLabel="New comment" submitLabel="Add comment" onSubmit={(text) => add(text, null)} />
      </div>
  );
  if (bare) return body;
  return <DetailSection title={`Comments${comments.length ? ` (${comments.length})` : ""}`}>{body}</DetailSection>;
}

/**
 * The comments of a working page (a count filling the screen) behind a
 * "Comments (n)" button in the title bar, in a side drawer.
 */
export function CommentsDrawerButton(props: {
  type: CommentRecordType;
  recordId: string;
  comments: RecordComment[];
  currentUserId: string | null;
  isAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const n = props.comments.length;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {n ? `Comments (${n})` : "Comments"}
      </Button>
      <Drawer isOpen={open} onClose={() => setOpen(false)}>
        <DrawerHeader>
          {n ? `Comments (${n})` : "Comments"}
          <DrawerCloseButton onClose={() => setOpen(false)} />
        </DrawerHeader>
        <DrawerBody>
          <RecordComments {...props} bare />
        </DrawerBody>
      </Drawer>
    </>
  );
}
