"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  EmptyState,
  FilterBar,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import {
  deleteTimeOffPolicy,
  setTimeOffPolicyActive,
} from "@/app/actions/time-off";
import { formatDate } from "@/lib/format";
import {
  VERSION_STATUS_LABEL,
  allowanceLabel,
  policyStatus,
  todayJakarta,
} from "@/lib/time-off";
import type { TimeOffPolicy } from "@/lib/supabase/types";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "future", label: "Future" },
];

const stop = (e: MouseEvent) => e.stopPropagation();

/** "New policy": the title bar's create button. The form is its own page. */
export function NewTimeOffPolicyButton({
  variant = "primary",
}: {
  variant?: "primary" | "secondary";
}) {
  return (
    <Button
      variant={variant}
      leftIcon={<Plus size={20} aria-hidden="true" />}
      href="/hr/time-off-policies/new"
    >
      New policy
    </Button>
  );
}

type ModalState =
  | { type: "delete"; policy: TimeOffPolicy }
  | { type: "deactivate"; policy: TimeOffPolicy }
  | null;

/** The time off policies list: status + search filters, the table, and its row actions. */
export function TimeOffPoliciesManager({
  policies,
  canCreate,
  canEdit,
  canDelete,
}: {
  policies: TimeOffPolicy[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const hasActions = canEdit || canDelete;
  const today = todayJakarta();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [modal, setModal] = useState<ModalState>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Filter bar state (client-side; the list is small).
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const visible = policies
    .filter((p) => {
      const statusOk = !statusFilter || policyStatus(p, today) === statusFilter;
      return (
        statusOk && p.name.toLowerCase().includes(query.trim().toLowerCase())
      );
    })
    // Defaults first, then by name.
    .sort(
      (a, b) =>
        Number(b.is_default) - Number(a.is_default) ||
        a.name.localeCompare(b.name),
    );
  const { rows: sorted, sortHead } = useTableSort(visible, {
    name: { type: "text", value: (p) => p.name },
    code: { type: "text", value: (p) => p.code },
    // Days a year, else the per-request cap; no limit sorts last.
    balance: {
      type: "number",
      value: (p) => (p.allowance_type === "yearly" ? (p.days ?? 0) : p.max_days_per_request),
    },
    pay: { type: "text", value: (p) => (p.is_paid ? "Paid" : "Unpaid") },
    assignedTo: { type: "number", value: (p) => p.employee_ids.length },
    effective: { type: "date", value: (p) => p.effective_date },
    status: { type: "text", value: (p) => VERSION_STATUS_LABEL[policyStatus(p, today)] },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  function handleDelete() {
    if (modal?.type !== "delete") return;
    const id = modal.policy.id;
    start(async () => {
      const res = await deleteTimeOffPolicy(id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Policy deleted");
      setModal(null);
      router.refresh();
    });
  }

  function setActive(policy: TimeOffPolicy, active: boolean) {
    start(async () => {
      const res = await setTimeOffPolicyActive(policy.id, active);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(active ? "Policy activated" : "Policy marked inactive");
      setModal(null);
      router.refresh();
    });
  }

  if (policies.length === 0) {
    return (
      <EmptyState
        title="No time off policies"
        description="Time off policies will appear here."
        action={
          canCreate ? <NewTimeOffPolicyButton variant="secondary" /> : undefined
        }
      />
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-5)",
      }}
    >
      <FilterBar
        left={
          <Autocomplete
            placeholder="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            isSearchable={false}
            isClearable
            options={STATUS_OPTIONS}
          />
        }
        right={
          <Input
            variant="search"
            aria-label="Search time off policies"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            style={{ minWidth: "var(--mp-sizes-56)" }}
          />
        }
      />

      {visible.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or status."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatusFilter(null);
                setQuery("");
              }}
            >
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("name", "Policy name")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("code", "Code")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("balance", "Balance")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("pay", "Pay")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("assignedTo", "Assigned to")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
                {hasActions && <TableHeaderCell aria-label="Actions" />}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((policy) => {
                const href = `/hr/time-off-policies/${policy.id}`;
                return (
                  <TableRow
                    key={policy.id}
                    interactive
                    onClick={() => router.push(href)}
                  >
                    <TableCell className="pxl-datatable__td--nowrap">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "var(--mp-spacing-2)",
                        }}
                      >
                        <TextLink
                          href={href}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.button !== 0
                            )
                              return;
                            e.preventDefault();
                            router.push(href);
                          }}
                        >
                          {policy.name}
                        </TextLink>
                        {policy.is_default && (
                          <Badge color={badgeColor("default")}>Default</Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell>{policy.code}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {allowanceLabel(policy)}
                    </TableCell>
                    <TableCell>{policy.is_paid ? "Paid" : "Unpaid"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {policy.employee_ids.length} crew
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {formatDate(policy.effective_date)}
                    </TableCell>
                    <TableCell>
                      <Badge color={badgeColor(policyStatus(policy, today))}>
                        {VERSION_STATUS_LABEL[policyStatus(policy, today)]}
                      </Badge>
                    </TableCell>
                    {hasActions && (
                      <TableCell align="right" onClick={stop}>
                        <RowActions
                          label={`Actions for ${policy.name}`}
                          groups={[
                            [
                              {
                                label: "Edit",
                                hidden: !canEdit,
                                onClick: () =>
                                  router.push(
                                    `/hr/time-off-policies/${policy.id}/edit`,
                                  ),
                              },
                              policy.active
                                ? {
                                    label: "Mark as inactive",
                                    hidden: !canEdit || policy.is_default,
                                    onClick: () =>
                                      setModal({ type: "deactivate", policy }),
                                  }
                                : {
                                    label: "Mark as active",
                                    hidden: !canEdit,
                                    onClick: () =>
                                      !pending && setActive(policy, true),
                                  },
                            ],
                            [
                              {
                                label: "Delete",
                                hidden: !canDelete || policy.is_default,
                                onClick: () => {
                                  setDeleteError(null);
                                  setModal({ type: "delete", policy });
                                },
                              },
                            ],
                          ]}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      <DeleteConfirmModal
        isOpen={modal?.type === "delete"}
        onClose={() => setModal(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="time off policy"
        title={`Delete ${modal?.type === "delete" ? modal.policy.name : "policy"}?`}
        description={
          deleteError ? (
            <Banner variant="danger">{deleteError}</Banner>
          ) : (
            "Crew will no longer be able to request this time off. Deleted policies cannot be restored."
          )
        }
        confirmLabel="Delete policy"
      />

      {/* Deactivate confirmation */}
      <Modal
        isOpen={modal?.type === "deactivate"}
        onClose={() => setModal(null)}
        size="md"
        isCloseOnEsc={false}
        isCloseOnOverlayClick={false}
      >
        <ModalContent>
          <ModalHeader>
            Mark {modal?.type === "deactivate" ? modal.policy.name : "policy"}{" "}
            inactive?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>
              Crew won&rsquo;t be able to request this time off. Requests
              already made stay as they are, and you can reactivate it anytime.
            </Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setModal(null)}>
                Cancel
              </Button>
              <Button
                isLoading={pending}
                onClick={() =>
                  modal?.type === "deactivate" && setActive(modal.policy, false)
                }
              >
                Mark inactive
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
