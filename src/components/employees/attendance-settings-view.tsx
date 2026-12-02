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
  Toggle,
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

/** A titled group of fields in the edit drawer: 12px under the title, 20px between fields. */
function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <Text as="h3" size="h3" weight="semiBold">
        {title}
      </Text>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>{children}</div>
    </section>
  );
}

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
export function AttendanceSettingsView({ settings }: { settings: AttendanceSettings | null }) {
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
                value: `${workDays} of 7 days`,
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
  const [earliest, setEarliest] = useState("");
  const [latest, setLatest] = useState("");
  // Each crew-app restriction is on when its values are set; off clears them.
  const [networkOn, setNetworkOn] = useState(false);
  const [gpsOn, setGpsOn] = useState(false);
  const [windowOn, setWindowOn] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function openEdit() {
    setLateGrace(String(settings.late_grace_minutes));
    setLateDir(settings.late_tolerance_direction);
    setEarlyGrace(String(settings.early_leave_grace_minutes));
    setWorkingDays(String(settings.working_days_per_week));
    setAllowedIps(settings.allowed_ips ?? "");
    setStoreLat(settings.store_lat != null ? String(settings.store_lat) : "");
    setStoreLng(settings.store_lng != null ? String(settings.store_lng) : "");
    setRadius(settings.geofence_radius_m != null ? String(settings.geofence_radius_m) : "");
    setEarliest(settings.clock_in_earliest?.slice(0, 5) ?? "");
    setLatest(settings.clock_in_latest?.slice(0, 5) ?? "");
    setNetworkOn(!!settings.allowed_ips?.trim());
    setGpsOn(settings.store_lat != null && settings.store_lng != null && settings.geofence_radius_m != null);
    setWindowOn(!!(settings.clock_in_earliest || settings.clock_in_latest));
    setErrors({});
    setServerError(null);
    setOpen(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (networkOn && !allowedIps.trim()) next.allowedIps = "You must fill in allowed network";
    if (gpsOn) {
      if (!storeLat.trim()) next.storeLat = "You must fill in latitude";
      if (!storeLng.trim()) next.storeLng = "You must fill in longitude";
      if (!radius.trim()) next.radius = "You must fill in radius";
    }
    if (windowOn && !earliest && !latest) next.window = "You must fill in at least one time";
    setErrors(next);
    if (Object.keys(next).length) return;
    start(async () => {
      const res = await updateAttendanceSettings(settings.id, {
        working_days_per_week: Number(workingDays),
        allowed_ips: networkOn ? allowedIps : "",
        late_grace_minutes: Number(lateGrace),
        late_tolerance_direction: lateDir,
        early_leave_grace_minutes: Number(earlyGrace),
        store_lat: gpsOn ? Number(storeLat) : null,
        store_lng: gpsOn ? Number(storeLng) : null,
        geofence_radius_m: gpsOn ? Number(radius) : null,
        require_location: gpsOn,
        clock_in_earliest: windowOn ? earliest : "",
        clock_in_latest: windowOn ? latest : "",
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
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormSection title="General">
                <FormControl
                  label="Working days per week"
                  htmlFor="working-days"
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
              </FormSection>

              {/* Where crew may clock in/out from the crew app. */}
              <FormSection title="Clock in/out via crew app">
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                    <Checkbox
                      label="Allowed network"
                      description="Only allow clock in/out from the store wifi. To get it: connect a phone or laptop to the store wifi, open ifconfig.me and copy the IP shown. Enter that IP (or a CIDR range, e.g. 203.0.113.10/32); separate several with commas."
                      checked={networkOn}
                      onChange={(e) => setNetworkOn(e.target.checked)}
                    />
                    {networkOn && (
                      <div style={{ paddingLeft: "calc(var(--mp-sizes-4) + var(--mp-spacing-3))" }}>
                        <FormControl
                          label="IP address or CIDR range"
                          htmlFor="allowed-ips"
                          isRequired
                          isInvalid={!!errors.allowedIps}
                          errorMessage={errors.allowedIps}
                          helpText="Use the store's exact IP, not a broad range like /24: crew on the same internet provider could clock in from home."
                        >
                          <Input
                            id="allowed-ips"
                            placeholder="e.g. 203.0.113.10"
                            value={allowedIps}
                            isFullWidth
                            isInvalid={!!errors.allowedIps}
                            onChange={(e) => setAllowedIps(e.target.value)}
                          />
                        </FormControl>
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                    <Checkbox
                      label="GPS location"
                      description="Only allow clock in/out within a radius of the store. To get the coordinates: at the store, open Google Maps, press and hold your spot on the map (right-click on a computer) and copy the numbers shown — latitude first, then longitude."
                      checked={gpsOn}
                      onChange={(e) => setGpsOn(e.target.checked)}
                    />
                    {gpsOn && (
                      <div style={{ paddingLeft: "calc(var(--mp-sizes-4) + var(--mp-spacing-3))" }}>
                        <FormRow columns={3}>
                          <FormControl label="Latitude" htmlFor="store-lat" isRequired isInvalid={!!errors.storeLat} errorMessage={errors.storeLat}>
                            <Input
                              id="store-lat"
                              inputMode="decimal"
                              placeholder="-6.200000"
                              value={storeLat}
                              isFullWidth
                              isInvalid={!!errors.storeLat}
                              onChange={(e) => setStoreLat(e.target.value)}
                            />
                          </FormControl>
                          <FormControl label="Longitude" htmlFor="store-lng" isRequired isInvalid={!!errors.storeLng} errorMessage={errors.storeLng}>
                            <Input
                              id="store-lng"
                              inputMode="decimal"
                              placeholder="106.816666"
                              value={storeLng}
                              isFullWidth
                              isInvalid={!!errors.storeLng}
                              onChange={(e) => setStoreLng(e.target.value)}
                            />
                          </FormControl>
                          <FormControl label="Radius" htmlFor="store-radius" isRequired isInvalid={!!errors.radius} errorMessage={errors.radius}>
                            <Input
                              id="store-radius"
                              inputMode="numeric"
                              suffix="m"
                              placeholder="100"
                              value={radius}
                              isFullWidth
                              isInvalid={!!errors.radius}
                              onChange={(e) => setRadius(cleanDecimal(e.target.value, true))}
                            />
                          </FormControl>
                        </FormRow>
                      </div>
                    )}
                  </div>
                </div>
              </FormSection>

              <FormSection title="Clock-in window">
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                  <Toggle
                    label="Limit clock-in time"
                    description="Only allow clock-in between these times. Off: crew can clock in any time."
                    checked={windowOn}
                    onChange={(e) => setWindowOn(e.target.checked)}
                  />
                  {windowOn && (
                    // Lined up with the toggle label (30px switch + its gap).
                    <div style={{ paddingLeft: "calc(30px + var(--mp-spacing-3))" }}>
                      <FormRow>
                        <FormControl label="From" htmlFor="clock-in-earliest" isInvalid={!!errors.window} errorMessage={errors.window}>
                          <Input
                            id="clock-in-earliest"
                            type="time"
                            value={earliest}
                            isFullWidth
                            isInvalid={!!errors.window}
                            onChange={(e) => setEarliest(e.target.value)}
                          />
                        </FormControl>
                        <FormControl label="Until" htmlFor="clock-in-latest" helpText="Leave one empty for no limit on that side.">
                          <Input id="clock-in-latest" type="time" value={latest} isFullWidth onChange={(e) => setLatest(e.target.value)} />
                        </FormControl>
                      </FormRow>
                    </div>
                  )}
                </div>
              </FormSection>

              <FormSection title="Tolerance">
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
              </FormSection>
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
