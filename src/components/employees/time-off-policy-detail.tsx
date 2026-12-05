"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ActionsMenu,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  DetailBody,
  DetailSection,
  InfoList,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  PageTabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Text,
  badgeColor,
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import {
  deleteTimeOffPolicy,
  setTimeOffPolicyActive,
} from "@/app/actions/time-off";
import {
  VERSION_STATUS_LABEL,
  allowanceLabel,
  carryOverExpiry,
  dayCount,
  policyHistory,
  policyStatus,
} from "@/lib/time-off";
import { formatDate } from "@/lib/format";
import type { TimeOffPolicy, TimeOffPolicyVersion } from "@/lib/supabase/types";
import type { PolicyCrew } from "@/components/employees/time-off-policy-form";
import { CrewAvatarName } from "@/components/shared/crew-name";

const LIST = "/hr/time-off-policies";
const secondary = { color: "var(--mp-colors-text-secondary)" };
const months = (n: number) => `${n} ${n === 1 ? "month" : "months"}`;
const yesNo = (on: boolean) => (on ? "Yes" : "No");

/** The policy detail's title-bar "Actions" menu: Edit, the status change, then Delete last. */
export function TimeOffPolicyDetailActions({
  policy,
  canEdit,
  canDelete,
}: {
  policy: TimeOffPolicy;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [modal, setModal] = useState<"delete" | "deactivate" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function setActive(active: boolean) {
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

  function handleDelete() {
    start(async () => {
      const res = await deleteTimeOffPolicy(policy.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Policy deleted");
      router.push(LIST);
      router.refresh();
    });
  }

  return (
    <>
      <ActionsMenu
        groups={[
          [
            {
              label: "Edit",
              href: `${LIST}/${policy.id}/edit`,
              hidden: !canEdit,
            },
            policy.active
              ? {
                  label: "Mark as inactive",
                  hidden: !canEdit || policy.is_default,
                  onClick: () => setModal("deactivate"),
                }
              : {
                  label: "Mark as active",
                  hidden: !canEdit,
                  onClick: () => !pending && setActive(true),
                },
          ],
          [
            {
              label: "Delete",
              hidden: !canDelete || policy.is_default,
              onClick: () => {
                setDeleteError(null);
                setModal("delete");
              },
            },
          ],
        ]}
      />

      <DeleteConfirmModal
        isOpen={modal === "delete"}
        onClose={() => setModal(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object="time off policy"
        title={`Delete ${policy.name}?`}
        description={
          deleteError ? (
            <Banner variant="danger">{deleteError}</Banner>
          ) : (
            "Crew will no longer be able to request this time off. Deleted policies cannot be restored."
          )
        }
        confirmLabel="Delete policy"
      />

      <Modal
        isOpen={modal === "deactivate"}
        onClose={() => setModal(null)}
        size="md"
        isCloseOnEsc={false}
        isCloseOnOverlayClick={false}
      >
        <ModalContent>
          <ModalHeader>
            Mark {policy.name} inactive?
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
              <Button isLoading={pending} onClick={() => setActive(false)}>
                Mark inactive
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

type Tab = "details" | "history";

/** "12 days a year, paid" style summary of one version, for the changelog. */
function versionSummary(v: TimeOffPolicyVersion) {
  return [allowanceLabel(v), v.is_paid ? "Paid" : "Unpaid"].join(", ");
}

/** A time off policy, read-only: its rules in effect today and assigned crew, with past and future rules in the Changelog tab. */
export function TimeOffPolicyDetail({
  policy,
  crew,
  today,
}: {
  policy: TimeOffPolicy;
  crew: PolicyCrew[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("details");
  const limited = policy.allowance_type === "yearly";
  const assigned = crew.filter((c) => policy.employee_ids.includes(c.id));
  const expiry = carryOverExpiry(policy, Number(today.slice(0, 4)));
  const status = policyStatus(policy, today);
  const newestFirst = [...policyHistory(policy.versions, today)].reverse();
  const { rows: sortedCrew, sortHead: crewSortHead } = useTableSort(assigned, {
    crew: { type: "text", value: (c) => c.name },
    jobPosition: { type: "text", value: (c) => c.jobPosition },
    jobLevel: { type: "text", value: (c) => c.jobLevel },
    department: { type: "text", value: (c) => c.department },
  });
  const { rows: sortedHistory, sortHead } = useTableSort(newestFirst, {
    effective: { type: "date", value: (r) => r.start },
    // Days a year, else the per-request cap; no limit sorts last.
    balance: {
      type: "number",
      value: (r) => (r.version.allowance_type === "yearly" ? (r.version.days ?? 0) : r.version.max_days_per_request),
    },
    waiting: { type: "number", value: (r) => r.version.min_service_months || null },
    carryOver: { type: "number", value: (r) => r.version.carry_over_days || null },
    notice: { type: "number", value: (r) => r.version.min_notice_days || null },
    status: { type: "text", value: (r) => VERSION_STATUS_LABEL[r.status] },
  });
  const crewRows = useLocalPagedRows(sortedCrew);
  const historyRows = useLocalPagedRows(sortedHistory);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-5)",
      }}
    >
      <PageTabs>
        <Tabs
          hasBorder={false}
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          items={[
            { value: "details", label: "Time off policy details" },
            { value: "history", label: "Changelog" },
          ]}
        />
      </PageTabs>

      {tab === "history" ? (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("balance", "Balance")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("waiting", "Waiting period")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("carryOver", "Carry over")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("notice", "Notice")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {historyRows.pageRows.map((row) => (
                <TableRow key={row.version.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.end
                      ? `${formatDate(row.start)} – ${formatDate(row.end)}`
                      : formatDate(row.start)}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {versionSummary(row.version)}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.version.min_service_months
                      ? months(row.version.min_service_months)
                      : "None"}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.version.carry_over_days
                      ? `Up to ${dayCount(row.version.carry_over_days)}`
                      : "None"}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.version.min_notice_days
                      ? `${dayCount(row.version.min_notice_days)} ahead`
                      : "None"}
                  </TableCell>
                  <TableCell>
                    <Badge color={badgeColor(row.status)}>
                      {VERSION_STATUS_LABEL[row.status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {historyRows.pagination}
        </div>
      ) : (
        <DetailBody>
          {/* The label/value sections keep the form's width; the crew table below takes the full stage. */}
          <div style={{ maxWidth: "var(--form-max-width)" }}>
            <DetailBody>
              <DetailSection title="Policy information">
                <InfoList
                  rows={[
                    { label: "Policy name", value: policy.name },
                    { label: "Policy code", value: policy.code },
                    {
                      label: "Effective date",
                      value: formatDate(policy.effective_date),
                    },
                    {
                      label: "Status",
                      value: (
                        <Badge color={badgeColor(status)}>
                          {VERSION_STATUS_LABEL[status]}
                        </Badge>
                      ),
                    },
                  ]}
                />
              </DetailSection>

              <DetailSection title="Balance">
                <InfoList
                  rows={[
                    {
                      label: "Balance limit",
                      value: limited ? "Limited" : "Unlimited",
                    },
                    {
                      label: "Days per year",
                      value: limited ? dayCount(policy.days ?? 0) : null,
                      hidden: !limited,
                    },
                    {
                      label: "Waiting period",
                      value: policy.min_service_months
                        ? months(policy.min_service_months)
                        : "None",
                    },
                    {
                      label: "Prorate the first year",
                      value: yesNo(policy.prorate_first_year),
                      hidden: !limited,
                    },
                    {
                      label: "Carry over unused days",
                      value: policy.carry_over_days
                        ? `Up to ${dayCount(policy.carry_over_days)}`
                        : "No",
                      hidden: !limited,
                    },
                    {
                      label: "Carried days expire at",
                      value: expiry
                        ? `${formatDate(expiry)}, every year`
                        : "End of the year",
                      hidden: !limited || !policy.carry_over_days,
                    },
                  ]}
                />
              </DetailSection>

              <DetailSection title="Request rules">
                <InfoList
                  rows={[
                    { label: "Paid leave", value: yesNo(policy.is_paid) },
                    {
                      label: "Show in the crew app",
                      value: yesNo(policy.show_in_crew_app),
                    },
                    {
                      label: "Half-day request",
                      value: yesNo(policy.allow_half_day),
                    },
                    {
                      label: "Maximum days per request",
                      value: policy.max_days_per_request
                        ? dayCount(policy.max_days_per_request)
                        : "No limit",
                    },
                    {
                      label: "Notice",
                      value: policy.min_notice_days
                        ? `${dayCount(policy.min_notice_days)} ahead`
                        : "None",
                    },
                    {
                      label: "Count rostered days off",
                      value: yesNo(policy.count_days_off),
                    },
                  ]}
                />
              </DetailSection>
            </DetailBody>
          </div>

          <DetailSection title={`Assigned crew (${assigned.length})`}>
            <div style={{ maxWidth: "var(--form-max-width)" }}>
              <InfoList
                rows={[
                  {
                    label: "Default for new crew",
                    value: yesNo(policy.default_for_new_crew),
                  },
                ]}
              />
            </div>
            {assigned.length === 0 ? (
              <Text as="p" size="body" style={secondary}>
                No crew assigned. Nobody can take this policy yet.
              </Text>
            ) : (
              <div>
                <Table packed>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>{crewSortHead("crew", "Crew")}</TableHeaderCell>
                      <TableHeaderCell>{crewSortHead("jobPosition", "Job position")}</TableHeaderCell>
                      <TableHeaderCell>{crewSortHead("jobLevel", "Job level")}</TableHeaderCell>
                      <TableHeaderCell>{crewSortHead("department", "Department")}</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {crewRows.pageRows.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>
                          <CrewAvatarName
                            id={c.id}
                            name={c.name}
                            photoUrl={c.photoUrl}
                          />
                        </TableCell>
                        <TableCell>{c.jobPosition ?? "—"}</TableCell>
                        <TableCell>{c.jobLevel ?? "—"}</TableCell>
                        <TableCell>{c.department ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {crewRows.pagination}
              </div>
            )}
          </DetailSection>
        </DetailBody>
      )}
    </div>
  );
}
