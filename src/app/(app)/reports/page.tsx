import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import {
  Button,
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

const REPORTS: { label: string; description: string; href: string; perm: typeof P[keyof typeof P] }[] = [
  {
    label: "Sales",
    description: "Sales totals, top products, and ingredient usage from recipes over a date range.",
    href: "/reports/sales",
    perm: P.SALES_READ,
  },
  {
    label: "Service charge",
    description: "Total service charge collected over a date range, broken down by day.",
    href: "/reports/service-charge",
    perm: P.SALES_READ,
  },
];

export default async function ReportsPage() {
  const profile = await getCurrentProfile();
  const visible = REPORTS.filter((r) => can(profile, r.perm));

  return (
    <Page title="Reports">
      {visible.length === 0 ? (
        <EmptyState title="No access" description="Your role can't view any report. Ask an admin for access." />
      ) : (
        <Table packed>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Report</TableHeaderCell>
              <TableHeaderCell>Description</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((r) => (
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
      )}
    </Page>
  );
}
