'use client';

import { type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ButtonGroup } from '../ButtonGroup';
import { PageTitle } from './PageTitle';
import { Skeleton } from '../Skeleton';
import { Table, TableHead, TableHeaderCell, TableRow, TableSkeleton } from '../Table';

export interface PageCrumb {
  label: string;
  /** Where the crumb goes. The last crumb is the current page and takes none. */
  href?: string;
}

export interface PageProps {
  title: string;
  /** Child-page variant (detail, new, edit): the trail above the title. */
  breadcrumb?: PageCrumb[];
  /** Beside the title, e.g. a status Badge. */
  titleAdornment?: ReactNode;
  /** Before the title, e.g. the record's Avatar. */
  leading?: ReactNode;
  /** Right of the title bar, secondary → primary (docs: page-title-bar.md). */
  actions?: ReactNode;
  children?: ReactNode;
}

/**
 * Pattern: **Page** — one page of the back office inside `BaseLayout` (`bare`):
 * the 72px `PageTitle` bar, then the white stage with the page body. The title
 * bar is never inside the stage. Server pages pass crumbs as hrefs.
 */
export function Page({ title, breadcrumb, titleAdornment, leading, actions, children }: PageProps) {
  const router = useRouter();
  return (
    <>
      <PageTitle
        title={title}
        titleAdornment={titleAdornment}
        leading={leading}
        actions={actions ? <ButtonGroup>{actions}</ButtonGroup> : undefined}
        breadcrumb={breadcrumb?.map((c) => ({
          label: c.label,
          onClick: c.href ? () => router.push(c.href!) : undefined,
        }))}
      />
      <div className="pxl-layout__stage">{children}</div>
    </>
  );
}

/**
 * The Page's loading state: the title bar with a placeholder title, then the
 * stage with a three-row table skeleton (rule/loading-skeleton).
 */
export function PageSkeleton({ columns = 6 }: { columns?: number }) {
  return (
    <>
      <div className="pxl-pagetitle" aria-hidden="true">
        <div className="pxl-pagetitle__main">
          <Skeleton width={200} height={24} />
        </div>
      </div>
      <div className="pxl-layout__stage" aria-busy="true">
        <Table aria-hidden="true">
          <TableHead>
            <TableRow>
              {Array.from({ length: columns }, (_, i) => (
                <TableHeaderCell key={i} />
              ))}
            </TableRow>
          </TableHead>
          <TableSkeleton columns={columns} />
        </Table>
      </div>
    </>
  );
}
