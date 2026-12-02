"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  DeleteConfirmModal,
  Popover,
  PopoverDivider,
  PopoverListItem,
  PopoverSubmenu,
  Text,
  toast,
} from "@/pixel";
import { ChevronDown } from "@/pixel/icons";
import { deleteCandidate, moveCandidatePosition, type HireComponent } from "@/app/actions/recruitment";
import { HIRING_STAGES, HIRING_STAGE_LABEL, type HiringStage } from "@/lib/recruitment";
import { useStageMove } from "@/components/recruitment/stage-move";

/**
 * The candidate page's title-bar "Actions" menu: Move to stage and Move to
 * position open as submenus; Delete candidate (last) confirms first.
 */
export function CandidateActions({
  candidateId,
  openingId,
  name,
  email,
  currentPositionId,
  positions,
  stage,
  hireComponents,
  canCreate,
  canEdit,
  canDelete,
}: {
  candidateId: string;
  openingId: string;
  name: string;
  /** Pre-fills the new crew's login when hiring. */
  email?: string | null;
  currentPositionId: string;
  positions: { id: string; name: string }[];
  stage: HiringStage;
  hireComponents: HireComponent[];
  /** Hire (move to Hired) creates the crew. */
  canCreate: boolean;
  /** Move to another stage or position. */
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const stageMove = useStageMove(hireComponents);

  function handleDelete() {
    start(async () => {
      const res = await deleteCandidate(candidateId);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Candidate deleted");
      setConfirmOpen(false);
      router.push(`/hr/recruitment/${openingId}`);
    });
  }

  function moveTo(positionId: string, positionName: string) {
    setMenuOpen(false);
    start(async () => {
      const res = await moveCandidatePosition(candidateId, positionId);
      if (!res.ok) {
        // A menu move has no field to show the failure under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`Moved to ${positionName} (Applied)`);
      router.push(`/hr/recruitment/${positionId}/c/${candidateId}`);
    });
  }

  const others = positions.filter((p) => p.id !== currentPositionId);

  return (
    <>
      <Popover
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        placement="bottom-end"
        minWidth={200}
        trigger={
          <Button
            rightIcon={<ChevronDown size={16} aria-hidden="true" />}
            aria-expanded={menuOpen}
            isLoading={pending || stageMove.pending}
            onClick={() => setMenuOpen((o) => !o)}
          >
            Actions
          </Button>
        }
      >
        {canEdit && (
          <>
            <PopoverSubmenu label="Move to stage">
              {HIRING_STAGES.filter((s) => s !== stage && (s !== "hired" || canCreate)).map((s) => (
                <PopoverListItem
                  key={s}
                  onClick={() => {
                    setMenuOpen(false);
                    stageMove.requestMove({ id: candidateId, name, stage, email }, s);
                  }}
                >
                  {HIRING_STAGE_LABEL[s]}
                </PopoverListItem>
              ))}
            </PopoverSubmenu>
            <PopoverSubmenu label="Move to position">
              {others.length === 0 ? (
                <PopoverListItem disabled>No other positions</PopoverListItem>
              ) : (
                others.map((p) => (
                  <PopoverListItem key={p.id} onClick={() => moveTo(p.id, p.name)}>
                    {p.name}
                  </PopoverListItem>
                ))
              )}
            </PopoverSubmenu>
          </>
        )}
        {canEdit && canDelete && <PopoverDivider />}
        {canDelete && (
          <PopoverListItem
            onClick={() => {
              setMenuOpen(false);
              setDeleteError(null);
              setConfirmOpen(true);
            }}
          >
            Delete candidate
          </PopoverListItem>
        )}
      </Popover>

      {stageMove.dialogs}

      <DeleteConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={name}
        confirmLabel="Delete candidate"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>This removes the candidate, their résumé, photo and comments. Deleted candidates cannot be restored.</Text>
          </div>
        }
      />
    </>
  );
}
