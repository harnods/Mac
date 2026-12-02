"use client";

import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextLink,
  usePagedRows,
} from "@/pixel";
import { PositionAcceptingToggle } from "@/components/recruitment/position-accepting-toggle";
import type { PositionRow } from "@/app/actions/recruitment";

/** Job positions with their candidate counts per stage; the whole row opens the pipeline. */
export function PositionsList({ positions, canEdit }: { positions: PositionRow[]; canEdit: boolean }) {
  const router = useRouter();
  const count = (n: number) => n || "—";
  const { pageRows, pagination } = usePagedRows(positions);

  return (
    <>
    <div>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Open</TableHeaderCell>
            <TableHeaderCell>Job position</TableHeaderCell>
            <TableHeaderCell align="right">Candidates</TableHeaderCell>
            <TableHeaderCell align="right">New</TableHeaderCell>
            <TableHeaderCell align="right">Screening</TableHeaderCell>
            <TableHeaderCell align="right">Interview</TableHeaderCell>
            <TableHeaderCell align="right">Offer</TableHeaderCell>
            <TableHeaderCell align="right">Hired</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {pageRows.map((p) => {
            const href = `/hr/recruitment/${p.id}`;
            return (
              <TableRow key={p.id} interactive onClick={() => router.push(href)}>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <PositionAcceptingToggle id={p.id} name={p.name} accepting={p.accepting_applications} canEdit={canEdit} />
                </TableCell>
                <TableCell>
                  <TextLink
                    href={href}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      router.push(href);
                    }}
                  >
                    {p.name}
                  </TextLink>
                </TableCell>
                <TableCell align="right">{p.candidate_count}</TableCell>
                <TableCell align="right">{count(p.stage_counts.applied)}</TableCell>
                <TableCell align="right">{count(p.stage_counts.screening)}</TableCell>
                <TableCell align="right">{count(p.stage_counts.interview)}</TableCell>
                <TableCell align="right">{count(p.stage_counts.offer)}</TableCell>
                <TableCell align="right">{count(p.stage_counts.hired)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {pagination}
    </div>
    </>
  );
}
