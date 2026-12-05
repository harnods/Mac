"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  EmptyState,
  FilterBar,
  Icon,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableSkeleton,
  Text,
  TextLink,
  Tooltip,
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Check, Copy } from "@/pixel/icons";
import { PositionsList } from "@/components/recruitment/positions-list";
import { searchCandidates, type CandidateHit, type PositionRow } from "@/app/actions/recruitment";
import { HIRING_STAGE_LABEL } from "@/lib/recruitment";

const muted = { color: "var(--mp-colors-text-secondary)" } as const;

/**
 * The Recruitment page body: the public apply link, a candidate search
 * (server search from two characters) and, when not searching, the job
 * positions with their pipeline counts.
 */
export function RecruitmentBrowser({
  positions,
  hireBase,
  canEdit,
}: {
  positions: PositionRow[];
  hireBase: string;
  canEdit: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<CandidateHit[] | null>(null);
  const [, startSearch] = useTransition();
  const seq = useRef(0);

  const query = q.trim();
  const searching = query.length >= 2;

  useEffect(() => {
    if (query.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- drop stale results when the query is cleared
      setHits(null);
      return;
    }
    const id = ++seq.current;
    const timer = setTimeout(() => {
      startSearch(async () => {
        const res = await searchCandidates(query);
        if (id === seq.current) setHits(res); // ignore results from a stale keystroke
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  function copyLink() {
    navigator.clipboard.writeText(hireBase).then(() => {
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
            <Text as="span" style={muted}>
              Apply link (all positions):
            </Text>
            <TextLink href={hireBase} target="_blank" rel="noopener">
              {hireBase.replace(/^https?:\/\//, "")}
            </TextLink>
            <Tooltip content={copied ? "Copied" : "Copy link"} placement="bottom">
              <Button variant="ghost" iconOnly aria-label="Copy apply link" onClick={copyLink}>
                <Icon size="sm">{copied ? <Check /> : <Copy />}</Icon>
              </Button>
            </Tooltip>
          </span>
        }
        right={
          <Input
            variant="search"
            aria-label="Search candidates"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ("")}
            isClearable
            style={{ minWidth: 240, maxWidth: 320 }}
          />
        }
      />

      {searching ? (
        <Results hits={hits} query={query} onClear={() => setQ("")} />
      ) : positions.length === 0 ? (
        <EmptyState
          title="No job positions"
          description="Job positions will appear here."
          action={
            <Button variant="secondary" href="/hr/job-positions">
              Go to job positions
            </Button>
          }
        />
      ) : (
        <PositionsList positions={positions} canEdit={canEdit} />
      )}
    </div>
  );
}

function Results({ hits, query, onClear }: { hits: CandidateHit[] | null; query: string; onClear: () => void }) {
  const router = useRouter();
  const { rows: sorted, sortHead } = useTableSort(hits ?? [], {
    candidate: { type: "text", value: (h) => h.name },
    position: { type: "text", value: (h) => h.position_name },
    stage: { type: "text", value: (h) => HIRING_STAGE_LABEL[h.stage] },
    // A fresh graduate counts as no experience.
    experience: { type: "number", value: (h) => (h.fresh_graduate ? 0 : h.experience_years) },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  const head = (
    <TableHead>
      <TableRow>
        <TableHeaderCell>{sortHead("candidate", "Candidate")}</TableHeaderCell>
        <TableHeaderCell>{sortHead("position", "Position")}</TableHeaderCell>
        <TableHeaderCell>{sortHead("stage", "Stage")}</TableHeaderCell>
        <TableHeaderCell>{sortHead("experience", "Experience")}</TableHeaderCell>
      </TableRow>
    </TableHead>
  );

  if (hits === null) {
    return (
      <Table aria-busy="true">
        {head}
        <TableSkeleton columns={4} />
      </Table>
    );
  }
  if (hits.length === 0) {
    return (
      <EmptyState
        inline
        title="No results found"
        description={`No candidates match “${query}”.`}
        action={
          <Button variant="secondary" onClick={onClear}>
            Clear search
          </Button>
        }
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <Text as="span" style={muted}>
        {hits.length} candidate{hits.length === 1 ? "" : "s"} found
      </Text>
      <div>
        <Table>
          {head}
          <TableBody>
            {pageRows.map((h) => {
              const href = `/hr/recruitment/${h.job_position_id}/c/${h.id}`;
              return (
                <TableRow key={h.id} interactive onClick={() => router.push(href)}>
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
                      {h.name}
                    </TextLink>
                    {h.snippet && (
                      <Text
                        as="span"
                        size="body-small"
                        className="pxl-datatable__sub"
                        style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {h.snippet}
                      </Text>
                    )}
                  </TableCell>
                  <TableCell>{h.position_name || "—"}</TableCell>
                  <TableCell>
                    <Badge color={badgeColor(h.stage)}>{HIRING_STAGE_LABEL[h.stage]}</Badge>
                  </TableCell>
                  <TableCell>
                    {h.fresh_graduate
                      ? "Fresh graduate"
                      : h.experience_years != null
                        ? `${h.experience_years} yr${h.experience_years === 1 ? "" : "s"}`
                        : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {pagination}
      </div>
    </div>
  );
}
