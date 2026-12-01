"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  DetailBody,
  DetailSection,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerFooter,
  DrawerHeader,
  EmptyState,
  FormControl,
  FormRow,
  InfoList,
  Input,
  Select,
  Text,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { updateAttendanceSettings } from "@/app/actions/attendance";
import type { AttendanceSettings } from "@/lib/supabase/types";

const secondary = { color: "var(--mp-colors-text-secondary)" };

const LATE_DIRECTION_OPTIONS = [
  { value: "after", label: "after shift start" },
  { value: "before", label: "before shift start" },
];

/** A setting's value with its explanation on the line below. */
function WithHint({ value, hint }: { value: ReactNode; hint: string }) {
  return (
    <>
      <Text as="span" style={{ display: "block" }}>
        {value}
      </Text>
      <Text as="span" size="body-small" style={{ display: "block", ...secondary }}>
        {hint}
      </Text>
    </>
  );
}

/** The attendance rules: tolerances, network, geofence, clock-in window. */
export function AttendanceSettingsView({ settings }: { settings: AttendanceSettings | null; isAdmin?: boolean }) {
  if (!settings) {
    return <EmptyState title="No attendance settings" description="Attendance settings are not available." />;
  }

  const workDays = settings.working_days_per_week ?? 6;
  const late = settings.late_grace_minutes ?? 15;
  const early = settings.early_leave_grace_minutes ?? 15;
  const dir = settings.late_tolerance_direction ?? "after";

  return (
    <div style={{ maxWidth: "var(--form-max-width)" }}>
      <DetailBody>
        <DetailSection title="Attendance rules">
          <InfoList
            rows={[
              {
                label: "Working days per week",
                value: (
                  <WithHint
                    value={`${workDays} of 7 days`}
                    hint={`${workDays} working day${workDays === 1 ? "" : "s"} and ${7 - workDays} day off per week.`}
                  />
                ),
              },
              {
                label: "Late tolerance",
                value: (
                  <WithHint
                    value={`${late} minute${late === 1 ? "" : "s"} ${dir} shift start`}
                    hint={
                      dir === "after"
                        ? `Clocking in more than ${late} minutes after the shift start time counts as Late.`
                        : `Crew must clock in at least ${late} minutes before the shift start time; later than that counts as Late.`
                    }
                  />
                ),
              },
              {
                label: "Early clock-out tolerance",
                value: (
                  <WithHint
                    value={`${early} minute${early === 1 ? "" : "s"} before shift end`}
                    hint={`Clocking out more than ${early} minutes before the shift end time counts as Early leave.`}
                  />
                ),
              },
              {
                label: "Allowed network (store wifi)",
                value: (
                  <WithHint
                    value={settings.allowed_ips || "Any network"}
                    hint={
                      settings.allowed_ips
                        ? "Crew can only clock in/out from these public IPs — the store wifi. Home/mobile data is blocked."
                        : "No restriction — crew can clock in/out from any network. Set the store's public IP(s) to lock it down."
                    }
                  />
                ),
              },
              {
                label: "Store location (geofence)",
                value: (
                  <WithHint
                    value={
                      settings.store_lat != null && settings.store_lng != null && settings.geofence_radius_m != null
                        ? `${settings.store_lat}, ${settings.store_lng} · ${settings.geofence_radius_m} m${settings.require_location ? " · required" : ""}`
                        : "Not set"
                    }
                    hint={
                      settings.store_lat != null
                        ? "Clock-in must be within this radius of the store (by phone GPS)."
                        : "No geofence — set the store's coordinates + radius to require clock-in at the store."
                    }
                  />
                ),
              },
              {
                label: "Clock-in time window",
                value: (
                  <WithHint
                    value={
                      settings.clock_in_earliest || settings.clock_in_latest
                        ? `${settings.clock_in_earliest?.slice(0, 5) ?? "—"} to ${settings.clock_in_latest?.slice(0, 5) ?? "—"}`
                        : "Any time"
                    }
                    hint="Clock-in outside this window is blocked."
                  />
                ),
              },
            ]}
          />
        </DetailSection>
      </DetailBody>
    </div>
  );
}

/** "Edit" in the title bar: the attendance rules in a Drawer form. */
export function EditAttendanceSettingsButton({ settings }: { settings: AttendanceSettings }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [lateGrace, setLateGrace] = useState("");
  const [lateDir, setLateDir] = useState<"before" | "after">("after");
  const [earlyGrace, setEarlyGrace] = useState("");
  const [workingDays, setWorkingDays] = useState("");
  const [allowedIps, setAllowedIps] = useState("");
  const [storeLat, setStoreLat] = useState("");
  const [storeLng, setStoreLng] = useState("");
  const [radius, setRadius] = useState("");
  const [requireLocation, setRequireLocation] = useState(false);
  const [earliest, setEarliest] = useState("");
  const [latest, setLatest] = useState("");

  function openEdit() {
    setLateGrace(String(settings.late_grace_minutes));
    setLateDir(settings.late_tolerance_direction);
    setEarlyGrace(String(settings.early_leave_grace_minutes));
    setWorkingDays(String(settings.working_days_per_week));
    setAllowedIps(settings.allowed_ips ?? "");
    setStoreLat(settings.store_lat != null ? String(settings.store_lat) : "");
    setStoreLng(settings.store_lng != null ? String(settings.store_lng) : "");
    setRadius(settings.geofence_radius_m != null ? String(settings.geofence_radius_m) : "");
    setRequireLocation(settings.require_location);
    setEarliest(settings.clock_in_earliest?.slice(0, 5) ?? "");
    setLatest(settings.clock_in_latest?.slice(0, 5) ?? "");
    setServerError(null);
    setOpen(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await updateAttendanceSettings(settings.id, {
        working_days_per_week: Number(workingDays),
        allowed_ips: allowedIps,
        late_grace_minutes: Number(lateGrace),
        late_tolerance_direction: lateDir,
        early_leave_grace_minutes: Number(earlyGrace),
        store_lat: storeLat.trim() ? Number(storeLat) : null,
        store_lng: storeLng.trim() ? Number(storeLng) : null,
        geofence_radius_m: radius.trim() ? Number(radius) : null,
        require_location: requireLocation,
        clock_in_earliest: earliest,
        clock_in_latest: latest,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Attendance settings saved");
      setOpen(false);
      router.refresh();
    });
  }

  const days = Number(workingDays) || 0;

  return (
    <>
      <Button variant="secondary" onClick={openEdit}>
        Edit
      </Button>
      <Drawer isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
          <DrawerHeader>
            Edit attendance settings
            <DrawerCloseButton onClose={() => setOpen(false)} />
          </DrawerHeader>
          <DrawerBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Working days per week"
                htmlFor="working-days"
                helpText={`${days} working day${days === 1 ? "" : "s"} and ${7 - days} day off per week.`}
              >
                <Input
                  id="working-days"
                  inputMode="numeric"
                  suffix="of 7 days"
                  value={workingDays}
                  isFullWidth
                  onChange={(e) => setWorkingDays(cleanDecimal(e.target.value, true))}
                />
              </FormControl>

              <FormControl
                label="Allowed network (store wifi)"
                htmlFor="allowed-ips"
                helpText="Store's public IP address(es) or CIDR range(s), comma-separated. Crew can only clock in/out from these. Leave empty to allow any network. Tip: use the store's exact public IP, not a broad /24 — an ISP block can let crew on the same provider clock in from home."
              >
                <Input id="allowed-ips" value={allowedIps} isFullWidth onChange={(e) => setAllowedIps(e.target.value)} />
              </FormControl>

              <FormRow columns={3}>
                <FormControl label="Latitude" htmlFor="store-lat">
                  <Input
                    id="store-lat"
                    inputMode="decimal"
                    value={storeLat}
                    isFullWidth
                    onChange={(e) => setStoreLat(e.target.value)}
                  />
                </FormControl>
                <FormControl label="Longitude" htmlFor="store-lng">
                  <Input
                    id="store-lng"
                    inputMode="decimal"
                    value={storeLng}
                    isFullWidth
                    onChange={(e) => setStoreLng(e.target.value)}
                  />
                </FormControl>
                <FormControl label="Radius (m)" htmlFor="store-radius">
                  <Input
                    id="store-radius"
                    inputMode="numeric"
                    value={radius}
                    isFullWidth
                    onChange={(e) => setRadius(cleanDecimal(e.target.value, true))}
                  />
                </FormControl>
              </FormRow>
              <Checkbox
                label="Require GPS location to clock in/out"
                description="Set the store's coordinates + radius (metres) to only allow clock-in within that circle. Tip: open Google Maps at the store, right-click → copy the lat, long."
                checked={requireLocation}
                onChange={(e) => setRequireLocation(e.target.checked)}
              />

              <FormRow>
                <FormControl label="Clock-in from" htmlFor="clock-in-earliest">
                  <Input id="clock-in-earliest" type="time" value={earliest} isFullWidth onChange={(e) => setEarliest(e.target.value)} />
                </FormControl>
                <FormControl
                  label="Clock-in until"
                  htmlFor="clock-in-latest"
                  helpText="Clock-in is blocked outside this window. Leave empty for no limit."
                >
                  <Input id="clock-in-latest" type="time" value={latest} isFullWidth onChange={(e) => setLatest(e.target.value)} />
                </FormControl>
              </FormRow>

              <FormRow>
                <FormControl
                  label="Late tolerance"
                  htmlFor="late-grace"
                  helpText={
                    lateDir === "after"
                      ? "Clock-in later than this past the shift start is marked Late."
                      : "Crew must clock in at least this early; clocking in later is marked Late."
                  }
                >
                  <Input
                    id="late-grace"
                    inputMode="numeric"
                    suffix="min"
                    value={lateGrace}
                    isFullWidth
                    onChange={(e) => setLateGrace(cleanDecimal(e.target.value, true))}
                  />
                </FormControl>
                <FormControl label="Counted from" htmlFor="late-dir">
                  <Select
                    id="late-dir"
                    value={lateDir}
                    isFullWidth
                    onChange={(e) => setLateDir(e.target.value as "before" | "after")}
                    options={LATE_DIRECTION_OPTIONS}
                  />
                </FormControl>
              </FormRow>

              <FormControl
                label="Early clock-out tolerance"
                htmlFor="early-grace"
                helpText="Clock-out earlier than this before the shift end is marked Early leave."
              >
                <Input
                  id="early-grace"
                  inputMode="numeric"
                  suffix="min before end"
                  value={earlyGrace}
                  isFullWidth
                  onChange={(e) => setEarlyGrace(cleanDecimal(e.target.value, true))}
                />
              </FormControl>
            </div>
          </DrawerBody>
          <DrawerFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                Save changes
              </Button>
            </ButtonGroup>
          </DrawerFooter>
        </form>
      </Drawer>
    </>
  );
}
