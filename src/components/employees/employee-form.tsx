"use client";

import { useState, useTransition, type FormEvent, Fragment } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Badge,
  Divider,
  Banner,
  Button,
  Checkbox,
  Dropzone,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Icon,
  Input,
  Radio,
  Select,
  Text,
  Textarea,
  Tooltip,
  toast,
} from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { MasterDataCombobox } from "@/components/employees/master-data-combobox";
import { cleanDecimal } from "@/components/shared/decimal";
import {
  createEmployee,
  updateEmployee,
  createDepartment,
  createJobPosition,
  createJobLevel,
  createEmploymentStatus,
} from "@/app/actions/employees";
import { createClient } from "@/lib/supabase/client";
import { tenantUploadPath } from "@/lib/supabase/tenant-path";
import { compressImage } from "@/lib/compress-image";
import type { Department, JobPosition, EmploymentStatus, JobLevel, Employee, Allowance, EmployeeAllowance } from "@/lib/supabase/types";

type Props = {
  departments: Department[];
  jobPositions: JobPosition[];
  employmentStatuses: EmploymentStatus[];
  jobLevels: JobLevel[];
  allowances: Allowance[];
  formulaComponentIds?: string[];
  employee?: Employee;
  onSuccess?: () => void;
  onCancel?: () => void;
};

type FieldKey =
  | "loginEmail"
  | "name"
  | "email"
  | "phone"
  | "joinDate"
  | "department"
  | "jobPosition"
  | "jobLevel"
  | "employmentStatus"
  | "photo";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const SALARY_UNIT_OPTIONS = [
  { value: "day", label: "per day" },
  { value: "month", label: "per month" },
];
const RATE_UNIT_OPTIONS = [
  { value: "day", label: "per day" },
  { value: "week", label: "per week" },
  { value: "month", label: "per month" },
];

const secondary = { color: "var(--mp-colors-text-secondary)" };
const stack = { display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" } as const;

/** Create / edit a crew (docs/patterns/Form.md): stacked sections, inline errors. */
/** Down to the first field: the section title (h2, 28px line) + its 12px gap. */
const PHOTO_OFFSET = "calc(28px + var(--mp-spacing-3))";

export function EmployeeForm({
  departments,
  jobPositions,
  employmentStatuses,
  jobLevels,
  allowances,
  formulaComponentIds = [],
  employee,
  onSuccess,
  onCancel,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const isEdit = !!employee;

  const [name, setName] = useState(employee?.name ?? "");
  const [email, setEmail] = useState(employee?.email ?? "");
  const [phone, setPhone] = useState(employee?.phone ?? "");
  const [birthdate, setBirthdate] = useState(employee?.birthdate ?? "");
  const [joinDate, setJoinDate] = useState(employee?.join_date ?? "");
  const [nik, setNik] = useState(employee?.nik ?? "");
  const [address, setAddress] = useState(employee?.address ?? "");
  const [gender, setGender] = useState<string>(employee?.gender ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(employee?.photo_url ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [departmentId, setDepartmentId] = useState<string | null>(employee?.department_id ?? null);
  const [jobPositionId, setJobPositionId] = useState<string | null>(employee?.job_position_id ?? null);
  const [jobLevelId, setJobLevelId] = useState<string | null>(employee?.job_level_id ?? null);
  const [employmentStatusId, setEmploymentStatusId] = useState<string | null>(employee?.employment_status_id ?? null);
  const [bankName, setBankName] = useState(employee?.bank_name ?? "");
  const [bankAccountNo, setBankAccountNo] = useState(employee?.bank_account_no ?? "");
  const [accountHolderName, setAccountHolderName] = useState(employee?.account_holder_name ?? "");
  const [basicSalary, setBasicSalary] = useState(employee?.basic_salary != null ? String(employee.basic_salary) : "");
  const [salaryUnit, setSalaryUnit] = useState<"day" | "month">(employee?.salary_unit ?? "month");
  const [allowanceRows, setAllowanceRows] = useState<EmployeeAllowance[]>(
    (employee?.allowances ?? []).map((r) => ({
      allowance_id: r.allowance_id,
      amount: r.amount ?? 0,
      rate_unit: r.rate_unit ?? "month",
      per_attendance: r.per_attendance ?? false,
    })),
  );
  const [loginEmail, setLoginEmail] = useState("");
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const clearError = (key: FieldKey) => setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  // Basic salary is per month; part-time crew can choose per day or per month.
  const statusName = employmentStatuses.find((s) => s.id === employmentStatusId)?.name.toLowerCase() ?? "";
  const isPartTime = statusName.includes("part");
  const effectiveSalaryUnit = isPartTime ? salaryUnit : "month";
  // Any payroll component can be attached to a crew (including Daily allowance).
  const addableAllowances = allowances;
  const usedIds = new Set(allowanceRows.map((r) => r.allowance_id));
  const formulaSet = new Set(formulaComponentIds);
  const availableToAdd = addableAllowances.filter((a) => !usedIds.has(a.id));

  const updateRow = (i: number, patch: Partial<EmployeeAllowance>) =>
    setAllowanceRows((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function handlePhotoFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    clearError("photo");
    if (!file.type.startsWith("image/")) {
      setErrors((prev) => ({ ...prev, photo: "Choose an image file (PNG, JPG or WebP)" }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((prev) => ({ ...prev, photo: "Photo cannot exceed 10 MB" }));
      return;
    }

    setUploadingPhoto(true);
    try {
      // Center-cropped to a square, like the apply form: every avatar is a square crop shown round.
      const compressed = await compressImage(file, 512, 0.82, true);
      const supabase = createClient();
      const path = await tenantUploadPath(supabase, `${employee?.id ?? crypto.randomUUID()}/${Date.now()}.jpg`);
      const { error } = await supabase.storage
        .from("crew-photos")
        .upload(path, compressed, { upsert: true, contentType: "image/jpeg" });
      if (error) {
        setErrors((prev) => ({ ...prev, photo: error.message }));
        return;
      }
      const { data } = supabase.storage.from("crew-photos").getPublicUrl(path);
      setPhotoUrl(data.publicUrl);
    } catch (err) {
      setErrors((prev) => ({ ...prev, photo: err instanceof Error ? err.message : "Could not upload the photo" }));
    } finally {
      setUploadingPhoto(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);

    // rule/form-errors-inline: every missing required field says so under itself.
    const next: Partial<Record<FieldKey, string>> = {};
    if (!name.trim()) next.name = "You must fill in name";
    if (!email.trim()) next.email = "You must fill in email";
    if (!phone.trim()) next.phone = "You must fill in WhatsApp no";
    if (!joinDate) next.joinDate = "You must fill in join date";
    if (!departmentId) next.department = "You must select department";
    if (!jobPositionId) next.jobPosition = "You must select job position";
    if (!jobLevelId) next.jobLevel = "You must select job level";
    if (!employmentStatusId) next.employmentStatus = "You must select employment status";
    // Every crew is a user: a new crew needs a login.
    if (!isEdit && !loginEmail.trim()) next.loginEmail = "You must fill in login email";
    else if (!isEdit && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginEmail.trim())) next.loginEmail = "Enter a valid email";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    start(async () => {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        birthdate,
        join_date: joinDate,
        nik: nik.trim(),
        address: address.trim(),
        gender: gender || null,
        photo_url: photoUrl,
        department_id: departmentId,
        job_position_id: jobPositionId,
        job_level_id: jobLevelId,
        employment_status_id: employmentStatusId,
        bank_name: bankName.trim(),
        bank_account_no: bankAccountNo.trim(),
        account_holder_name: accountHolderName.trim(),
        basic_salary: basicSalary === "" ? null : Number(basicSalary),
        salary_unit: effectiveSalaryUnit,
        daily_allowance: null,
        allowances: allowanceRows
          .filter((r) => r.allowance_id)
          .map((r) => ({
            allowance_id: r.allowance_id,
            amount: formulaSet.has(r.allowance_id) ? 0 : Number(r.amount) || 0,
            rate_unit: r.rate_unit ?? "month",
            per_attendance: (r.rate_unit ?? "month") === "day" ? !!r.per_attendance : false,
          })),
        login_email: isEdit ? "" : loginEmail.trim(),
      };

      const res = isEdit ? await updateEmployee(employee!.id, payload) : await createEmployee(payload);

      if (!res.ok) {
        setServerError(res.error);
        return;
      }

      toast.success(isEdit ? "Changes saved" : "Crew created");
      router.refresh();
      if (onSuccess) {
        onSuccess();
      } else if (isEdit) {
        router.push(`/hr/crew/${employee!.id}`);
      } else {
        router.push(res.id ? `/hr/crew/${res.id}` : "/hr/crew");
      }
    });
  }

  return (
    // The form keeps its 6-column width; the photo sits to its right, level
    // with the first field.
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--mp-spacing-8)" }}>
      <FormLayout onSubmit={submit} style={{ flex: "1 1 var(--form-max-width)" }}>
        {serverError && <Banner variant="danger">{serverError}</Banner>}

        <FormSection title="Employee info">
          <FormControl label="Name" htmlFor="name" isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
            <Input
              id="name"
              value={name}
              isFullWidth
              isInvalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
            />
          </FormControl>

          <FormRow>
            <FormControl label="Email" htmlFor="email" isRequired isInvalid={!!errors.email} errorMessage={errors.email}>
              <Input
                id="email"
                type="email"
                value={email}
                isFullWidth
                isInvalid={!!errors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
              />
            </FormControl>
            <FormControl label="WhatsApp no" htmlFor="phone" isRequired isInvalid={!!errors.phone} errorMessage={errors.phone}>
              <Input
                id="phone"
                type="text"
                inputMode="tel"
                value={phone}
                isFullWidth
                isInvalid={!!errors.phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearError("phone");
                }}
              />
            </FormControl>
          </FormRow>

          <FormRow>
            <FormControl label="Birthdate" htmlFor="birthdate">
              <DatePicker id="birthdate" value={birthdate} onChange={setBirthdate} />
            </FormControl>
            <FormControl label="NIK" htmlFor="nik">
              <Input id="nik" type="text" value={nik} isFullWidth onChange={(e) => setNik(e.target.value)} />
            </FormControl>
          </FormRow>

          <FormControl label="Gender">
            <div role="radiogroup" aria-label="Gender" style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-6)" }}>
              {(["male", "female"] as const).map((g) => (
                <Radio
                  key={g}
                  name="gender"
                  value={g}
                  checked={gender === g}
                  onChange={() => setGender(g)}
                  label={g === "male" ? "Male" : "Female"}
                />
              ))}
            </div>
          </FormControl>

          <FormControl label="Address" htmlFor="address">
            <Textarea id="address" value={address} rows={3} isFullWidth onChange={(e) => setAddress(e.target.value)} />
          </FormControl>
        </FormSection>

        <FormSection title="Employment info">
          <FormRow>
            <FormControl label="Join date" htmlFor="join-date" isRequired isInvalid={!!errors.joinDate} errorMessage={errors.joinDate}>
              <DatePicker
                id="join-date"
                value={joinDate}
                isInvalid={!!errors.joinDate}
                onChange={(v) => {
                  setJoinDate(v);
                  clearError("joinDate");
                }}
              />
            </FormControl>
            <FormControl label="Job position" isRequired isInvalid={!!errors.jobPosition} errorMessage={errors.jobPosition}>
              <MasterDataCombobox
                options={jobPositions}
                value={jobPositionId}
                onChange={(id) => {
                  setJobPositionId(id);
                  clearError("jobPosition");
                  // Department follows the position's department.
                  const pos = jobPositions.find((p) => p.id === id);
                  if (pos?.department_id) {
                    setDepartmentId(pos.department_id);
                    clearError("department");
                  }
                }}
                placeholder="Select position"
                entityLabel="Job position"
                onCreate={(dataName) => createJobPosition({ name: dataName, department_id: departmentId })}
              />
            </FormControl>
          </FormRow>

          <FormRow>
            <FormControl label="Department" isRequired isInvalid={!!errors.department} errorMessage={errors.department}>
              <MasterDataCombobox
                options={departments}
                value={departmentId}
                onChange={(id) => {
                  setDepartmentId(id);
                  clearError("department");
                }}
                placeholder="Select department"
                entityLabel="Department"
                onCreate={(dataName) => createDepartment({ name: dataName })}
              />
            </FormControl>
            <FormControl label="Job level" isRequired isInvalid={!!errors.jobLevel} errorMessage={errors.jobLevel}>
              <MasterDataCombobox
                options={jobLevels}
                value={jobLevelId}
                onChange={(id) => {
                  setJobLevelId(id);
                  clearError("jobLevel");
                }}
                placeholder="Select level"
                entityLabel="Job level"
                onCreate={(dataName) => createJobLevel({ name: dataName })}
              />
            </FormControl>
          </FormRow>

          <FormRow>
            <FormControl
              label="Employment status"
              isRequired
              isInvalid={!!errors.employmentStatus}
              errorMessage={errors.employmentStatus}
            >
              <MasterDataCombobox
                options={employmentStatuses}
                value={employmentStatusId}
                onChange={(id) => {
                  setEmploymentStatusId(id);
                  clearError("employmentStatus");
                }}
                placeholder="Select status"
                entityLabel="Employment status"
                onCreate={(dataName) => createEmploymentStatus({ name: dataName })}
              />
            </FormControl>
          </FormRow>
        </FormSection>

        {/* Crew login (create only — for existing crew, set it from the detail page) */}
        {!isEdit && (
          <FormSection title="Crew login">
            <FormControl
              label="Login email"
              htmlFor="login-email"
              isRequired
              isInvalid={!!errors.loginEmail}
              errorMessage={errors.loginEmail}
              helpText="Every crew is a user: they sign in to me.machimoto.cafe with this email. First password crew-2026, changed on first login."
            >
              <Input
                id="login-email"
                type="email"
                value={loginEmail}
                isFullWidth
                isInvalid={!!errors.loginEmail}
                onChange={(e) => {
                  setLoginEmail(e.target.value);
                  clearError("loginEmail");
                }}
              />
            </FormControl>
          </FormSection>
        )}

        <FormSection title="Bank info">
          <FormRow>
            <FormControl label="Bank name" htmlFor="bank-name">
              <Input id="bank-name" value={bankName} isFullWidth onChange={(e) => setBankName(e.target.value)} />
            </FormControl>
            <FormControl label="Bank account number" htmlFor="bank-account-no">
              <Input
                id="bank-account-no"
                inputMode="numeric"
                value={bankAccountNo}
                isFullWidth
                onChange={(e) => setBankAccountNo(e.target.value)}
              />
            </FormControl>
          </FormRow>
          <FormControl label="Account holder name" htmlFor="account-holder">
            <Input
              id="account-holder"
              value={accountHolderName}
              isFullWidth
              onChange={(e) => setAccountHolderName(e.target.value)}
            />
          </FormControl>
        </FormSection>

        <FormSection title="Compensation">
          {isPartTime ? (
            <FormRow>
              <FormControl label="Basic salary" htmlFor="basic-salary">
                <Input
                  id="basic-salary"
                  inputMode="numeric"
                  prefix="Rp"
                  value={basicSalary}
                  isFullWidth
                  onChange={(e) => setBasicSalary(cleanDecimal(e.target.value, true))}
                />
              </FormControl>
              <FormControl label="Salary basis" htmlFor="salary-unit">
                <Select
                  id="salary-unit"
                  value={salaryUnit}
                  isFullWidth
                  onChange={(e) => setSalaryUnit(e.target.value as "day" | "month")}
                  options={SALARY_UNIT_OPTIONS}
                />
              </FormControl>
            </FormRow>
          ) : (
            // Half the form (3 of 6 columns), like the part-time row above.
            <FormRow>
              <FormControl label="Basic salary" htmlFor="basic-salary">
                <Input
                  id="basic-salary"
                  inputMode="numeric"
                  prefix="Rp"
                  suffix="per month"
                  value={basicSalary}
                  isFullWidth
                  onChange={(e) => setBasicSalary(cleanDecimal(e.target.value, true))}
                />
              </FormControl>
            </FormRow>
          )}

          {/* Payroll components: an h3 sub-section (12px to its content), the
              components as flat groups split by dividers (rule/form-repeat-no-box). */}
          <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            <Text as="h3" size="h3" weight="semiBold">
              Payroll components
            </Text>
            <div style={stack}>
              {allowanceRows.length === 0 && (
                <Text size="body-small" style={secondary}>
                  No payroll components yet.
                </Text>
              )}
              {allowanceRows.map((row, i) => {
                const opts = addableAllowances.filter((a) => a.id === row.allowance_id || !usedIds.has(a.id));
                const isFormula = !!row.allowance_id && formulaSet.has(row.allowance_id);
                const unit = row.rate_unit ?? "month";
                const componentName = addableAllowances.find((a) => a.id === row.allowance_id)?.name ?? "component";
                return (
                  <Fragment key={i}>
                    {i > 0 && <Divider />}
                    {/* One component: its number pill in a column of its own on the
                        left, then the select and Amount + Rate, ending on the half-form
                        line (3 of 6 columns). The remove button sits just outside, to
                        the right of the select. */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "var(--mp-spacing-3)",
                        width: "calc((100% - var(--mp-spacing-6)) / 2)",
                      }}
                    >
                      {/* Fixed width so every component's fields line up, whatever the number. */}
                      <div style={{ flex: "none", width: "var(--mp-spacing-6)", display: "flex", justifyContent: "center" }}>
                        <Badge variant="tableStatus" color="information">
                          {i + 1}
                        </Badge>
                      </div>
                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                        <div style={{ position: "relative" }}>
                          <FormControl
                            label="Component"
                            htmlFor={`component-${i}`}
                          >
                            <Select
                              id={`component-${i}`}
                              placeholder="Select component"
                              value={row.allowance_id}
                              isFullWidth
                              onChange={(e) => updateRow(i, { allowance_id: e.target.value })}
                              options={opts.map((a) => ({
                                value: a.id,
                                label: `${a.name} · ${a.type === "deduction" ? "Deduction" : "Earning"}`,
                              }))}
                            />
                          </FormControl>
                          <div style={{ position: "absolute", bottom: 0, left: "calc(100% + var(--mp-spacing-2))" }}>
                            <Tooltip content="Remove component">
                              <Button
                                type="button"
                                variant="ghost"
                                iconOnly
                                aria-label={`Remove ${componentName}`}
                                onClick={() => setAllowanceRows((rows) => rows.filter((_, j) => j !== i))}
                              >
                                <Icon size="sm">
                                  <CircleMinus />
                                </Icon>
                              </Button>
                            </Tooltip>
                          </div>
                        </div>

                        {isFormula ? (
                          <Text size="body-small" style={secondary}>
                            Auto calculated. This component has a formula, so its amount is worked out when payroll runs.
                          </Text>
                        ) : (
                          <>
                            <FormRow>
                              <FormControl label="Amount" htmlFor={`component-${i}-amount`}>
                                <Input
                                  id={`component-${i}-amount`}
                                  inputMode="numeric"
                                  prefix="Rp"
                                  value={String(row.amount ?? "")}
                                  isFullWidth
                                  onChange={(e) => updateRow(i, { amount: Number(cleanDecimal(e.target.value, true)) || 0 })}
                                />
                              </FormControl>
                              <FormControl label="Rate" htmlFor={`component-${i}-rate`}>
                                <Select
                                  id={`component-${i}-rate`}
                                  value={unit}
                                  isFullWidth
                                  onChange={(e) => updateRow(i, { rate_unit: e.target.value as "day" | "week" | "month" })}
                                  options={RATE_UNIT_OPTIONS}
                                />
                              </FormControl>
                            </FormRow>
                            {unit === "day" && (
                              <Checkbox
                                label="Per attendance"
                                description={
                                  row.per_attendance
                                    ? "Paid only for days the crew clocked in. Absent days and day off earn nothing."
                                    : "Paid for every working day in the period, regardless of attendance."
                                }
                                checked={!!row.per_attendance}
                                onChange={(e) => updateRow(i, { per_attendance: e.target.checked })}
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </Fragment>
                );
              })}
              {availableToAdd.length > 0 && (
                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setAllowanceRows((rows) => [
                        ...rows,
                        { allowance_id: availableToAdd[0]?.id ?? "", amount: 0, rate_unit: "month", per_attendance: false },
                      ])
                    }
                  >
                    Add component
                  </Button>
                </div>
              )}
              {addableAllowances.length === 0 && (
                <Text size="body-small" style={secondary}>
                  Add payroll components in Settings → Payroll component.
                </Text>
              )}
            </div>
          </section>
        </FormSection>

        <FormActions>
          <Button type="button" variant="ghost" onClick={() => (onCancel ? onCancel() : router.back())}>
            Cancel
          </Button>
          <Button type="submit" isLoading={pending || uploadingPhoto}>
            {isEdit ? "Save changes" : "Save"}
          </Button>
        </FormActions>
      </FormLayout>
      <div style={{ paddingTop: PHOTO_OFFSET }}>
            <FormControl label="Photo" isInvalid={!!errors.photo} errorMessage={errors.photo} helpText="Auto-compressed on upload.">
              <Dropzone
                accept="image/png,image/jpeg,image/webp"
                onFilesSelected={handlePhotoFiles}
                isDisabled={uploadingPhoto}
                isInvalid={!!errors.photo}
                preview={photoUrl ? { url: photoUrl, name: name || "Crew photo" } : null}
                onClearPreview={() => setPhotoUrl(null)}
                shape="avatar"
                placeholder={uploadingPhoto ? "Uploading…" : "Upload photo"}
              />
            </FormControl>
      </div>
    </div>
  );
}
