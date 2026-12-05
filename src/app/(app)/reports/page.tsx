import { getCurrentProfile } from "@/lib/auth";
import { STORE_REPORTS, canSeeReport } from "@/lib/store-reports";
import {
  Button,
  DetailBody,
  DetailSection,
  EmptyState,
  Page,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/pixel";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const profile = await getCurrentProfile();
  const groups = STORE_REPORTS.map((g) => ({ ...g, reports: g.reports.filter((r) => canSeeReport(profile, r)) })).filter((g) => g.reports.length);

  return (
    <Page title="Reports">
      {groups.length === 0 ? (
        <EmptyState title="No access" description="Your role can't view any report. Ask an admin for access." />
      ) : (
        <DetailBody>
          {groups.map((g) => (
            <DetailSection key={g.title} title={g.title}>
              {/* Same Report column width in every group, so the tables line up. */}
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell style={{ width: "25%" }}>Report</TableHeaderCell>
                    <TableHeaderCell>What it shows</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {g.reports.map((r) => (
                    <TableRow key={r.href}>
                      <TableCell className="pxl-datatable__td--nowrap">
                        <Button variant="textLink" href={r.href}>
                          {r.label}
                        </Button>
                      </TableCell>
                      <TableCell className="pxl-datatable__td--wrap">{r.description}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DetailSection>
          ))}
        </DetailBody>
      )}
    </Page>
  );
}
