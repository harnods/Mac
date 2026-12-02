import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import {
  Avatar,
  Badge,
  DetailBody,
  DetailSection,
  Icon,
  InfoList,
  Page,
  Text,
  TextLink,
  Timeline,
  badgeColor,
} from "@/pixel";
import { CheckCircle, Circle } from "@/pixel/icons";
import { getCandidate, getResumeSignedUrl, getCandidateComments, getCandidateEvents, getPositions, getHireComponents, type CandidateEvent } from "@/app/actions/recruitment";
import { CandidateActions } from "@/components/recruitment/candidate-actions";
import { CandidateComments } from "@/components/recruitment/candidate-comments";
import { HIRING_STAGE_LABEL, ageFromBirthDate } from "@/lib/recruitment";
import { formatRp, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

const muted = { color: "var(--mp-colors-text-secondary)" } as const;
const prose = { whiteSpace: "pre-wrap" } as const;
/** The résumé panel: fills the viewport height below the title bar. */
const resumeHeight = "calc(100vh - var(--mp-spacing-32))";

function waLink(phone: string) {
  const digits = phone.replace(/[^0-9]/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}`;
}

function birthRow(place: string | null | undefined, date: string | null | undefined) {
  const age = ageFromBirthDate(date);
  return [place, date, age != null ? `${age} thn` : null].filter(Boolean).join(", ") || "—";
}

export default async function CandidateDetailPage({ params }: { params: Promise<{ id: string; candidateId: string }> }) {
  const { id, candidateId } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  if (!perms.view) {
    if (perms.create) redirect("/hr/recruitment");
    notFound();
  }
  const data = await getCandidate(candidateId);
  if (!data || data.positionId !== id) notFound();
  const c = data.candidate;

  const [resume, comments, events, positions, hireComponents] = await Promise.all([
    c.resume_path ? getResumeSignedUrl(candidateId) : Promise.resolve(null),
    getCandidateComments(candidateId),
    getCandidateEvents(candidateId),
    getPositions(),
    perms.create && perms.edit ? getHireComponents() : Promise.resolve([]),
  ]);
  const resumeUrl = resume && resume.ok ? resume.data!.url : null;

  return (
    <Page
      title={c.name}
      breadcrumb={[
        { label: "Recruitment", href: "/hr/recruitment" },
        { label: data.positionName, href: `/hr/recruitment/${id}` },
      ]}
      leading={<Avatar src={c.photo_url ?? undefined} alt={c.name} fallback={c.name} size="lg" />}
      titleAdornment={<Badge variant="additionalInformation" color={badgeColor(c.stage)}>{HIRING_STAGE_LABEL[c.stage]}</Badge>}
      actions={
        perms.edit || perms.delete ? (
          <CandidateActions
            candidateId={c.id}
            openingId={id}
            name={c.name}
            email={c.email}
            currentPositionId={id}
            positions={positions.map((p) => ({ id: p.id, name: p.name }))}
            stage={c.stage}
            hireComponents={hireComponents}
            canCreate={perms.create}
            canEdit={perms.edit}
            canDelete={perms.delete}
          />
        ) : undefined
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, calc(var(--mp-spacing-64) * 2)), 1fr))",
          gap: "var(--mp-spacing-8)",
          alignItems: "start",
        }}
      >
        {/* Left: what the candidate filled in, activity and comments */}
        <DetailBody>
          <DetailSection title="Candidate info">
            <InfoList
              rows={[
                { label: "Position", value: data.positionName },
                {
                  label: "WhatsApp",
                  value: (
                    <TextLink href={waLink(c.whatsapp)} target="_blank" rel="noopener">
                      {c.whatsapp}
                    </TextLink>
                  ),
                },
                { label: "Tempat, tanggal lahir", value: birthRow(c.birth_place, c.birth_date) },
                { label: "Domisili", value: c.domicile },
                {
                  label: "Google Maps",
                  hidden: !c.maps_link,
                  value: c.maps_link ? (
                    <TextLink href={c.maps_link} target="_blank" rel="noopener">
                      Buka lokasi
                    </TextLink>
                  ) : null,
                },
                { label: "Tinggi badan", value: c.height_cm != null ? `${c.height_cm} cm` : null },
                { label: "Ekspektasi salary", value: c.expected_salary != null ? `${formatRp(c.expected_salary)} / bulan` : null },
                {
                  label: "Status saat ini",
                  value:
                    c.employment_status === "working"
                      ? "Sedang bekerja"
                      : c.employment_status === "not_working"
                        ? "Tidak sedang bekerja"
                        : null,
                },
                {
                  label: "Masa notice",
                  hidden: !(c.employment_status === "working" && c.notice_period),
                  value: c.notice_period,
                },
                { label: "Paling cepat join", value: c.earliest_join },
                { label: "Bersedia sistem kerja", value: c.agree_terms == null ? null : c.agree_terms ? "Ya" : "Tidak" },
                {
                  label: "Bersedia on-site interview",
                  value: c.agree_interview == null ? null : c.agree_interview ? "Ya" : "Tidak",
                },
                { label: "Applied", value: formatDateTime(c.created_at) },
              ]}
            />
          </DetailSection>

          <DetailSection title="Pengalaman kerja">
            {c.fresh_graduate ? (
              <Text as="span" style={muted}>
                Fresh graduate / belum pernah bekerja.
              </Text>
            ) : c.work_experiences && c.work_experiences.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {c.work_experiences.map((ex, i) => (
                  <div key={i} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                    <Text as="h3" size="h3" weight="semiBold">
                      {ex.place || `Pengalaman ${i + 1}`}
                    </Text>
                    {(ex.position || ex.period) && (
                      <Text as="span" size="body-small" style={muted}>
                        {[ex.position, ex.period].filter(Boolean).join(" · ")}
                      </Text>
                    )}
                    {ex.jobdesk && (
                      <Text as="p" size="body" style={prose}>
                        {ex.jobdesk}
                      </Text>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Text as="span" style={muted}>
                —
              </Text>
            )}
          </DetailSection>

          {c.cover_note && (
            <DetailSection title="Kontribusi">
              <Text as="p" size="body" style={prose}>
                {c.cover_note}
              </Text>
            </DetailSection>
          )}
          {c.stage === "rejected" && c.reject_reason && (
            <DetailSection title="Rejection reason">
              <Text as="p" size="body" style={prose}>
                {c.reject_reason}
              </Text>
            </DetailSection>
          )}

          <ActivityLog events={events} />

          <CandidateComments candidateId={c.id} comments={comments} canEdit={perms.edit} />
        </DetailBody>

        {/* Right: résumé preview — fills to the bottom */}
        <div
          style={{
            position: "sticky",
            top: "var(--mp-spacing-4)",
            height: resumeHeight,
            border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
            borderRadius: "var(--pxl-radius-md)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--mp-colors-background-neutral-subtle)",
          }}
        >
          {resumeUrl ? (
            <iframe
              src={`${resumeUrl}#toolbar=0&navpanes=0&view=FitH`}
              title="Résumé"
              style={{ width: "100%", height: "100%", border: 0, background: "var(--mp-colors-background-stage)" }}
            />
          ) : (
            <Text as="span" style={muted}>
              No résumé attached.
            </Text>
          )}
        </div>
      </div>
    </Page>
  );
}

function eventText(e: CandidateEvent): string {
  if (e.type === "applied") return "Applied";
  const to = e.to_stage ? HIRING_STAGE_LABEL[e.to_stage as keyof typeof HIRING_STAGE_LABEL] ?? e.to_stage : "?";
  if (e.type === "hired") return `Hired${e.actor ? ` by ${e.actor}` : ""}`;
  return `Moved to ${to}${e.actor ? ` by ${e.actor}` : ""}`;
}

function ActivityLog({ events }: { events: CandidateEvent[] }) {
  return (
    <DetailSection title="Activity log">
      {events.length === 0 ? (
        <Text as="span" style={muted}>
          No activity yet.
        </Text>
      ) : (
        <Timeline
          items={events.map((e) => ({
            value: e.id,
            icon: <Icon size="sm">{e.type === "hired" ? <CheckCircle aria-hidden="true" /> : <Circle aria-hidden="true" />}</Icon>,
            content: <Text as="span">{eventText(e)}</Text>,
            caption: formatDateTime(e.created_at),
          }))}
        />
      )}
    </DetailSection>
  );
}
