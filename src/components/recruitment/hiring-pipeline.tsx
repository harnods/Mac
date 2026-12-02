"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Avatar, Badge, Button, EmptyState, Icon, Text, TextLink, Tooltip, badgeColor } from "@/pixel";
import { ChevronLeft, ChevronRight, StickyNote } from "@/pixel/icons";
import { formatRp } from "@/lib/format";
import {
  HIRING_STAGES, HIRING_STAGE_LABEL as STAGE_LABEL, earliestJoinLabel, formatExperience, totalExperience, type HiringStage,
} from "@/lib/recruitment";
import { type Candidate, type HireComponent } from "@/app/actions/recruitment";
import { useStageMove } from "@/components/recruitment/stage-move";

function waLink(phone: string) {
  const digits = phone.replace(/[^0-9]/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}`;
}

/** Total experience, added up from the periods the candidate typed. Those are
 *  freehand, so say "~" — and when none of them parse, fall back to counting
 *  the jobs rather than inventing a number. */
function experienceLabel(c: Candidate) {
  if (c.fresh_graduate) return "Fresh graduate";
  const { months, parsed, entries } = totalExperience(c.work_experiences);
  if (parsed > 0) return `~${formatExperience(months)} experience`;
  if (entries > 0) return `${entries} past ${entries === 1 ? "job" : "jobs"}`;
  return "No experience listed";
}

/* Board layout — tokens only. A column is 288px (64 + 8 spacing steps). */
const COLUMN_WIDTH = "calc(var(--mp-spacing-64) + var(--mp-spacing-8))";
const muted: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const border = "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)";

const board: CSSProperties = {
  display: "flex",
  gap: "var(--mp-spacing-4)",
  overflowX: "auto",
  paddingBottom: "var(--mp-spacing-3)",
};
const column = (isOver: boolean): CSSProperties => ({
  width: COLUMN_WIDTH,
  flexShrink: 0,
  display: "flex",
  flexDirection: "column",
  gap: "var(--mp-spacing-2)",
  padding: "var(--mp-spacing-1)",
  borderRadius: "var(--pxl-radius-md)",
  background: isOver ? "var(--pxl-interactive-hover-bg)" : undefined,
});
const card = (isDragged: boolean): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap: "var(--mp-spacing-2)",
  padding: "var(--mp-spacing-3)",
  border,
  borderRadius: "var(--pxl-radius-md)",
  background: "var(--mp-colors-background-surface)",
  cursor: "pointer",
  opacity: isDragged ? 0.5 : 1,
});
const emptyColumn: CSSProperties = {
  padding: "var(--mp-spacing-3)",
  border: "var(--mp-border-widths-sm) dashed var(--mp-colors-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  textAlign: "center",
};

function Line({ children }: { children: ReactNode }) {
  return (
    <Text as="span" size="body-small" style={{ display: "block", ...muted }}>
      {children}
    </Text>
  );
}

/**
 * The hiring pipeline: one column per stage, a card per candidate. Admins drag
 * a card to another column to move it (Rejected asks for a reason, Hired for
 * salary + components, via `useStageMove`). A click opens the candidate.
 */
export function HiringPipeline({
  candidates,
  canCreate,
  canEdit,
  openingId,
  hireComponents,
  summary,
}: {
  candidates: Candidate[];
  /** Moving a candidate to Hired creates the crew. */
  canCreate: boolean;
  /** Moving a candidate between stages. */
  canEdit: boolean;
  openingId: string;
  hireComponents: HireComponent[];
  /** Shown left of the scroll buttons, e.g. "Kitchen · 4 candidates". */
  summary?: ReactNode;
}) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [overStage, setOverStage] = useState<HiringStage | null>(null);
  const { requestMove, dialogs } = useStageMove(hireComponents);
  const boardRef = useRef<HTMLDivElement>(null);
  const scrollBoard = (dir: -1 | 1) => boardRef.current?.scrollBy({ left: dir * 304, behavior: "smooth" });
  const open = (c: Candidate) => router.push(`/hr/recruitment/${openingId}/c/${c.id}`);

  if (candidates.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {summary && <Text as="span" style={muted}>{summary}</Text>}
        <EmptyState
          title="No candidates"
          description="Candidates will appear here. Share the apply link."
          action={
            <Button variant="secondary" href="/hr/recruitment">
              View apply link
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}>
        <Text as="span" style={muted}>
          {summary}
        </Text>
        <span style={{ display: "inline-flex", gap: "var(--mp-spacing-2)" }}>
          <Tooltip content="Scroll left" placement="bottom">
            <Button variant="secondary" iconOnly aria-label="Scroll left" onClick={() => scrollBoard(-1)}>
              <Icon size="sm">
                <ChevronLeft />
              </Icon>
            </Button>
          </Tooltip>
          <Tooltip content="Scroll right" placement="bottom">
            <Button variant="secondary" iconOnly aria-label="Scroll right" onClick={() => scrollBoard(1)}>
              <Icon size="sm">
                <ChevronRight />
              </Icon>
            </Button>
          </Tooltip>
        </span>
      </div>

      <div ref={boardRef} style={board}>
        {HIRING_STAGES.map((stage) => {
          const list = candidates.filter((c) => c.stage === stage);
          return (
            <section
              key={stage}
              aria-label={STAGE_LABEL[stage]}
              onDragOver={(e) => {
                if (dragId && (stage !== "hired" || canCreate)) {
                  e.preventDefault();
                  setOverStage(stage);
                }
              }}
              onDragLeave={() => setOverStage((s) => (s === stage ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const c = candidates.find((x) => x.id === dragId);
                setOverStage(null);
                setDragId(null);
                if (c) requestMove(c, stage);
              }}
              style={column(overStage === stage)}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "var(--mp-spacing-1) var(--mp-spacing-2)",
                }}
              >
                <Text as="span" weight="semiBold">
                  {STAGE_LABEL[stage]}
                </Text>
                <Text as="span" style={muted}>
                  {list.length}
                </Text>
              </div>

              {list.map((c) => (
                <div
                  key={c.id}
                  role="link"
                  tabIndex={0}
                  aria-label={`Open ${c.name}`}
                  draggable={canEdit}
                  onDragStart={() => {
                    setDragId(c.id);
                    setDragging(true);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverStage(null);
                    setTimeout(() => setDragging(false), 0);
                  }}
                  onClick={() => {
                    if (!dragging) open(c);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") open(c);
                  }}
                  style={card(dragId === c.id)}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)", minWidth: 0 }}>
                    <Avatar src={c.photo_url ?? undefined} alt={c.name} fallback={c.name} size="md" />
                    <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                      <Text
                        as="span"
                        weight="semiBold"
                        style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {c.name}
                      </Text>
                      {c.hired_employee_id && (
                        <span>
                          <Badge color={badgeColor("hired")}>In crew</Badge>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    {c.expected_salary != null && <Line>Expected {formatRp(c.expected_salary)}</Line>}
                    <Line>{experienceLabel(c)}</Line>
                    {c.height_cm != null && <Line>Height {c.height_cm} cm</Line>}
                    {c.earliest_join && <Line>Can join: {earliestJoinLabel(c.earliest_join)}</Line>}
                  </div>

                  {c.stage === "rejected" && c.reject_reason && <Line>Reason: {c.reject_reason}</Line>}
                  {c.latest_comment && (
                    <span style={{ display: "flex", alignItems: "flex-start", gap: "var(--mp-spacing-1)", ...muted }}>
                      <Icon size="sm">
                        <StickyNote aria-hidden="true" />
                      </Icon>
                      <Text
                        as="span"
                        size="body-small"
                        style={{
                          ...muted,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {c.latest_comment}
                      </Text>
                    </span>
                  )}

                  <span onClick={(e) => e.stopPropagation()}>
                    <TextLink href={waLink(c.whatsapp)} target="_blank" rel="noopener">
                      WhatsApp
                    </TextLink>
                  </span>
                </div>
              ))}
              {list.length === 0 && (
                <div style={emptyColumn}>
                  <Text as="span" style={muted}>
                    —
                  </Text>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {dialogs}
    </div>
  );
}
