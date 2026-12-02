"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, ButtonGroup, DetailSection, FormControl, Text, Textarea, toast } from "@/pixel";
import { formatDateTime } from "@/lib/format";
import { addCandidateComment, type CandidateComment } from "@/app/actions/recruitment";

const muted = { color: "var(--mp-colors-text-secondary)" } as const;

/** Notes about a candidate: add one, then the list (newest as the server orders them). */
export function CandidateComments({
  candidateId,
  comments,
  canEdit,
}: {
  candidateId: string;
  comments: CandidateComment[];
  /** Adding a comment needs the Edit permission. */
  canEdit: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) {
      setError("You must fill in comment");
      return;
    }
    setError(null);
    setServerError(null);
    start(async () => {
      const res = await addCandidateComment(candidateId, body);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      setBody("");
      toast.success("Comment added");
      router.refresh();
    });
  }

  return (
    <DetailSection title="Comments">
      {canEdit && (
        <form
          onSubmit={add}
          noValidate
          style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}
        >
          {serverError && <Banner variant="danger">{serverError}</Banner>}
          <FormControl label="New comment" htmlFor="candidate-comment" isInvalid={!!error} errorMessage={error}>
            <Textarea
              id="candidate-comment"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              isInvalid={!!error}
              isFullWidth
            />
          </FormControl>
          <ButtonGroup footer>
            <Button type="submit" variant="secondary" isLoading={pending}>
              Add comment
            </Button>
          </ButtonGroup>
        </form>
      )}

      {comments.length === 0 ? (
        <Text as="span" style={muted}>
          No comments yet.
        </Text>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
          {comments.map((c) => (
            <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
              <div
                style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}
              >
                <Text as="span" weight="semiBold">
                  {c.author ?? "—"}
                </Text>
                <Text as="span" size="body-small" style={muted}>
                  {formatDateTime(c.created_at)}
                </Text>
              </div>
              <Text as="p" size="body" style={{ whiteSpace: "pre-wrap" }}>
                {c.body}
              </Text>
            </div>
          ))}
        </div>
      )}
    </DetailSection>
  );
}
