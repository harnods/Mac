"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  DeleteConfirmModal,
  Icon,
  RowActions,
  TableCell,
  TableRow,
  Text,
  TextLink,
  Tooltip,
  badgeColor,
  toast,
} from "@/pixel";
import { Monitor, Pencil, Smartphone } from "@/pixel/icons";
import { AttendanceFormDialog } from "@/components/employees/attendance-form-dialog";
import { ShiftEditDialog } from "@/components/employees/shift-edit-dialog";
import { deleteAttendance, updateAttendanceShift, type AttendanceFormData } from "@/app/actions/attendance";
import { formatDate, formatDateTime, updaterName } from "@/lib/format";
import { attendanceStatuses, workDurationMinutes, formatMinutes, formatTime, type AttendanceGrace } from "@/lib/attendance";
import type { AttendanceWithRelations } from "@/lib/supabase/types";
import type { OvertimeSummary } from "@/components/employees/attendance-table";
import { CrewName } from "@/components/shared/crew-name";

const STATUS_LABEL: Record<string, string> = {
  present: "Present",
  late: "Late",
  "early-leave": "Early leave",
};

const secondary = { color: "var(--mp-colors-text-secondary)" };
const stop = (e: MouseEvent) => e.stopPropagation();

export function AttendanceTableRow({
  record,
  overtime = null,
  canEdit,
  canDelete,
  formData,
  grace,
  showDate = true,
  showShift = true,
  showClockIn = true,
  showClockOut = true,
  showBreak = true,
  showOtClockIn = false,
  showOtClockOut = false,
  showOtBreak = false,
  showDuration = true,
  showStatus = true,
  showNote = true,
  showSource = true,
  showLocation = false,
  showRecordedBy = true,
  showLastUpdated = true,
}: {
  record: AttendanceWithRelations;
  overtime?: OvertimeSummary | null;
  canEdit: boolean;
  canDelete: boolean;
  formData: AttendanceFormData;
  grace?: AttendanceGrace;
  showDate?: boolean;
  showShift?: boolean;
  showClockIn?: boolean;
  showClockOut?: boolean;
  showBreak?: boolean;
  showOtClockIn?: boolean;
  showOtClockOut?: boolean;
  showOtBreak?: boolean;
  showDuration?: boolean;
  showStatus?: boolean;
  showNote?: boolean;
  showSource?: boolean;
  showLocation?: boolean;
  showRecordedBy?: boolean;
  showLastUpdated?: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [shiftEditOpen, setShiftEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, start] = useTransition();

  const statuses = attendanceStatuses(record, grace);
  const shiftDuration = workDurationMinutes(record);
  const otMinutes = overtime ? Math.round((overtime.hours || 0) * 60) : 0;
  // Total = shift worked + overtime. Dash only when there's neither.
  const duration = shiftDuration == null && otMinutes === 0 ? null : (shiftDuration ?? 0) + otMinutes;
  const crewName = record.employees?.name ?? "Crew";

  function handleDelete() {
    start(async () => {
      const res = await deleteAttendance(record.id);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Attendance deleted");
      setDeleteOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <TableRow>
        <TableCell className="pxl-datatable__td--nowrap">
          {/* The crew's name with their job position underneath. */}
          <Text as="span" style={{ display: "block" }}>
            {record.employees ? <CrewName id={record.employee_id} name={record.employees.name} /> : "—"}
          </Text>
          {record.employees?.job_positions?.name && (
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {record.employees.job_positions.name}
            </Text>
          )}
        </TableCell>
        {showDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(record.work_date)}</TableCell>}
        {showShift && (
          <TableCell className="pxl-datatable__td--nowrap">
            {/* The change-shift button sits right after the shift name and
                shows on row hover (or keyboard focus), as on the crew detail. */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--mp-spacing-2)" }}>
              <div>
                {record.shifts ? (
                  <>
                    <Text as="span" style={{ display: "block" }}>
                      {record.shifts.name}
                    </Text>
                    {record.shifts.start_time && record.shifts.end_time && (
                      <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                        {formatTime(record.shifts.start_time)}–{formatTime(record.shifts.end_time)}
                      </Text>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </div>
              {canEdit && (
                <Tooltip content="Change shift">
                  <Button
                    variant="ghost"
                    iconOnly
                    className="pxl-row-hover-reveal"
                    aria-label={`Change shift for ${crewName}`}
                    onClick={() => setShiftEditOpen(true)}
                  >
                    <Icon size="sm">
                      <Pencil />
                    </Icon>
                  </Button>
                </Tooltip>
              )}
            </div>
          </TableCell>
        )}
        {showClockIn && <TableCell className="pxl-datatable__td--nowrap">{formatTime(record.clock_in) || "—"}</TableCell>}
        {showClockOut && <TableCell className="pxl-datatable__td--nowrap">{formatTime(record.clock_out) || "—"}</TableCell>}
        {showBreak && <TableCell align="right">{record.clock_in ? `${record.break_minutes}m` : "—"}</TableCell>}
        {showOtClockIn && (
          <TableCell className="pxl-datatable__td--nowrap">{overtime?.clock_in ? formatTime(overtime.clock_in) : "—"}</TableCell>
        )}
        {showOtClockOut && (
          <TableCell className="pxl-datatable__td--nowrap">{overtime?.clock_out ? formatTime(overtime.clock_out) : "—"}</TableCell>
        )}
        {showOtBreak && <TableCell align="right">{overtime?.clock_in ? `${overtime.break_minutes}m` : "—"}</TableCell>}
        {showDuration && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {duration != null ? formatMinutes(duration) : "—"}
          </TableCell>
        )}
        {showStatus && (
          <TableCell>
            {statuses.length === 0 ? (
              "—"
            ) : (
              <span style={{ display: "inline-flex", gap: "var(--mp-spacing-1)", whiteSpace: "nowrap" }}>
                {statuses.map((s) => (
                  <Badge key={s} color={badgeColor(s)}>
                    {STATUS_LABEL[s] ?? s}
                  </Badge>
                ))}
              </span>
            )}
          </TableCell>
        )}
        {showNote && <TableCell>{record.note || "—"}</TableCell>}
        {showSource && (
          <TableCell>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
              {record.source === "mobile" ? <Smartphone size={16} aria-hidden="true" /> : <Monitor size={16} aria-hidden="true" />}
              {record.source === "mobile" ? "Mobile" : "Web"}
            </span>
          </TableCell>
        )}
        {showLocation && (
          <TableCell>
            {record.clock_in_ip || (record.clock_in_lat != null && record.clock_in_lng != null) ? (
              <>
                {record.clock_in_ip && (
                  <Text as="span" style={{ display: "block" }}>
                    {record.clock_in_ip}
                  </Text>
                )}
                {record.clock_in_lat != null && record.clock_in_lng != null && (
                  <TextLink
                    href={`https://maps.google.com/?q=${record.clock_in_lat},${record.clock_in_lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View on map
                  </TextLink>
                )}
              </>
            ) : (
              "—"
            )}
          </TableCell>
        )}
        {showRecordedBy && <TableCell className="pxl-datatable__td--nowrap">{updaterName(record.creator)}</TableCell>}
        {showLastUpdated && (
          <TableCell className="pxl-datatable__td--nowrap">
            <span style={secondary}>{formatDateTime(record.updated_at)}</span>
          </TableCell>
        )}
        {(canEdit || canDelete) && (
          <TableCell align="right" onClick={stop}>
            <RowActions
              label={`Actions for ${crewName}`}
              groups={[
                [{ label: "Edit", hidden: !canEdit, onClick: () => setEditOpen(true) }],
                [{ label: "Delete", hidden: !canDelete, onClick: () => setDeleteOpen(true) }],
              ]}
            />
          </TableCell>
        )}
      </TableRow>

      {canEdit && editOpen && (
        <AttendanceFormDialog formData={formData} record={record} open={editOpen} onOpenChange={setEditOpen} />
      )}

      {canEdit && (
        <ShiftEditDialog
          shifts={formData.shifts}
          currentShiftId={record.shifts?.id ?? null}
          contextLabel={`${crewName} · ${formatDate(record.work_date)}`}
          open={shiftEditOpen}
          onOpenChange={setShiftEditOpen}
          onSave={(sid) => updateAttendanceShift(record.id, sid)}
          onSaved={() => router.refresh()}
        />
      )}

      {canDelete && (
        <DeleteConfirmModal
          isOpen={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={handleDelete}
          isLoading={pending}
          object="attendance"
          description={`This removes ${crewName}'s attendance for ${formatDate(record.work_date)}. Deleted attendance cannot be restored.`}
          confirmLabel="Delete attendance"
        />
      )}
    </>
  );
}
